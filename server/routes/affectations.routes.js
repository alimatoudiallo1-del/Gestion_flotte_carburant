const express = require("express");
const { db } = require("../config/firebase");
const {
    FieldValue,
    Timestamp
} = require("firebase-admin/firestore");

const verifierAuthentification = require("../middleware/authentification");
const autoriserRoles = require("../middleware/autorisation");

const router = express.Router();

router.use(verifierAuthentification);

const gestionnaire = autoriserRoles("gestionnaire");

// 1. AFFECTER UN VEHICULE A UN CONDUCTEUR
router.post("/", gestionnaire, async (req, res) => {
    try {
        const { vehiculeId, conducteurId, dateDebut } = req.body;

        if (!vehiculeId || !conducteurId) {
            return res.status(400).json({
                message: "Le véhicule et le conducteur sont obligatoires."
            });
        }

        let dateDebutTimestamp = Timestamp.now();

        if (dateDebut !== undefined) {
            const date = new Date(dateDebut);

            if (Number.isNaN(date.getTime())) {
                return res.status(400).json({
                    message: "Date de début invalide."
                });
            }

            dateDebutTimestamp = Timestamp.fromDate(date);
        }

        const vehiculeRef = db.collection("vehicules").doc(vehiculeId);
        const conducteurRef = db.collection("users").doc(conducteurId);

        const affectationRef = db.collection("affectations").doc();

        await db.runTransaction(async transaction => {

            const vehiculeDoc = await transaction.get(vehiculeRef);
            const conducteurDoc = await transaction.get(conducteurRef);

            if (!vehiculeDoc.exists) {
                throw new Error("VEHICULE_INTRouvable");
            }

            if (!conducteurDoc.exists) {
                throw new Error("CONDUCTEUR_INTROUVABLE");
            }

            const vehicule = vehiculeDoc.data();
            const conducteur = conducteurDoc.data();

            if (!vehicule.actif || vehicule.etat !== "disponible") {
                throw new Error("VEHICULE_INDISPONIBLE");
            }

            if (!conducteur.actif || conducteur.role !== "conducteur") {
                throw new Error("CONDUCTEUR_INACTIF");
            }

            // Vérifier qu'aucune affectation active n'existe
            // déjà pour ce véhicule.
            const affectationsActives = db.collection("affectations")
                .where("vehiculeId", "==", vehiculeId)
                .where("dateFin", "==", null);

            const resultat = await transaction.get(affectationsActives);

            if (!resultat.empty) {
                throw new Error("VEHICULE_DEJA_AFFECTE");
            }

            transaction.set(affectationRef, {
                vehiculeId,
                conducteurId,
                dateDebut: dateDebutTimestamp,
                dateFin: null,
                createdAt: FieldValue.serverTimestamp(),
                updatedAt: FieldValue.serverTimestamp()
            });
        });

        return res.status(201).json({
            message: "Véhicule affecté avec succès.",
            affectationId: affectationRef.id
        });

    } catch (error) {
        console.error("Erreur affectation :", error);

        const erreurs = {
            VEHICULE_INTRouvable: [404, "Véhicule introuvable."],
            CONDUCTEUR_INTROUVABLE: [404, "Conducteur introuvable."],
            VEHICULE_INDISPONIBLE: [400, "Ce véhicule n'est pas disponible."],
            CONDUCTEUR_INACTIF: [400, "Ce conducteur est inactif ou son rôle est incorrect."],
            VEHICULE_DEJA_AFFECTE: [409, "Ce véhicule possède déjà une affectation active."]
        };

        if (erreurs[error.message]) {
            const [status, message] = erreurs[error.message];

            return res.status(status).json({ message });
        }

        return res.status(500).json({
            message: "Impossible de créer l'affectation."
        });
    }
});

// 2. CONSULTER TOUTES LES AFFECTATIONS
router.get("/", gestionnaire, async (req, res) => {
    try {
        const resultat = await db.collection("affectations")
            .orderBy("dateDebut", "desc")
            .get();

        const affectations = resultat.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        return res.status(200).json({
            nombre: affectations.length,
            affectations
        });

    } catch (error) {
        console.error("Erreur liste affectations :", error);

        return res.status(500).json({
            message: "Impossible de récupérer les affectations."
        });
    }
});

// 3. CONSULTER LES AFFECTATIONS D'UN CONDUCTEUR
router.get("/conducteur/:uid", async (req, res) => {
    try {
        const uid = req.params.uid;

        if (
            req.userData.role !== "gestionnaire" &&
            req.user.uid !== uid
        ) {
            return res.status(403).json({
                message: "Accès interdit."
            });
        }

        const resultat = await db.collection("affectations")
            .where("conducteurId", "==", uid)
            .get();

        const affectations = resultat.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        return res.status(200).json({
            nombre: affectations.length,
            affectations
        });

    } catch (error) {
        console.error("Erreur affectations conducteur :", error);

        return res.status(500).json({
            message: "Impossible de récupérer les affectations."
        });
    }
});

// 4. CONSULTER UNE AFFECTATION
router.get("/:id", async (req, res) => {
    try {
        const document = await db.collection("affectations")
            .doc(req.params.id)
            .get();

        if (!document.exists) {
            return res.status(404).json({
                message: "Affectation introuvable."
            });
        }

        const affectation = document.data();

        if (
            req.userData.role !== "gestionnaire" &&
            affectation.conducteurId !== req.user.uid
        ) {
            return res.status(403).json({
                message: "Accès interdit."
            });
        }

        return res.status(200).json({
            id: document.id,
            ...affectation
        });

    } catch (error) {
        console.error("Erreur consultation affectation :", error);

        return res.status(500).json({
            message: "Impossible de récupérer cette affectation."
        });
    }
});

// 5. TERMINER UNE AFFECTATION
router.patch("/:id/terminer", gestionnaire, async (req, res) => {
    try {
        const reference = db.collection("affectations")
            .doc(req.params.id);

        await db.runTransaction(async transaction => {

            const document = await transaction.get(reference);

            if (!document.exists) {
                throw new Error("AFFECTATION_INTROUVABLE");
            }

            const affectation = document.data();

            if (affectation.dateFin !== null) {
                throw new Error("AFFECTATION_DEJA_TERMINEE");
            }

            transaction.update(reference, {
                dateFin: FieldValue.serverTimestamp(),
                updatedAt: FieldValue.serverTimestamp()
            });
        });

        return res.status(200).json({
            message: "Affectation terminée avec succès."
        });

    } catch (error) {
        console.error("Erreur fin affectation :", error);

        if (error.message === "AFFECTATION_INTROUVABLE") {
            return res.status(404).json({
                message: "Affectation introuvable."
            });
        }

        if (error.message === "AFFECTATION_DEJA_TERMINEE") {
            return res.status(400).json({
                message: "Cette affectation est déjà terminée."
            });
        }

        return res.status(500).json({
            message: "Impossible de terminer l'affectation."
        });
    }
});

module.exports = router;