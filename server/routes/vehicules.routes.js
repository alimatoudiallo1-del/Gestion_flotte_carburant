const express = require("express");
const { db } = require("../config/firebase");
const { FieldValue } = require("firebase-admin/firestore");

const verifierAuthentification = require("../middleware/authentification");
const autoriserRoles = require("../middleware/autorisation");

const router = express.Router();

router.use(verifierAuthentification);

// Vérifier que l'utilisateur est gestionnaire
function verifierGestionnaire(req, res, next) {
    return autoriserRoles("gestionnaire")(req, res, next);
}

// Champs autorisés pour les véhicules
const champsAutorises = [
    "immatriculation",
    "marque",
    "modele",
    "type",
    "carburant",
    "capaciteReservoir",
    "kilometrage",
    "etat"
];

// Normalisation de l'immatriculation
function normaliserImmatriculation(valeur) {
    return valeur.trim().toUpperCase().replace(/\s+/g, "");
}

// 1. AJOUTER UN VEHICULE
router.post("/", verifierGestionnaire, async (req, res) => {
    try {
        const {
            immatriculation,
            marque,
            modele,
            type,
            carburant,
            capaciteReservoir,
            kilometrage
        } = req.body;

        if (!immatriculation || !type || !carburant) {
            return res.status(400).json({
                message: "L'immatriculation, le type et le carburant sont obligatoires."
            });
        }

        const immatriculationNormalisee =
            normaliserImmatriculation(immatriculation);

        if (!immatriculationNormalisee) {
            return res.status(400).json({
                message: "Immatriculation invalide."
            });
        }

        const capacite = Number(capaciteReservoir ?? 0);
        const km = Number(kilometrage ?? 0);

        if (
            !Number.isFinite(capacite) ||
            !Number.isFinite(km) ||
            capacite < 0 ||
            km < 0
        ) {
            return res.status(400).json({
                message: "La capacité et le kilométrage doivent être des nombres positifs."
            });
        }

        const doublon = await db.collection("vehicules")
            .where("immatriculationNormalisee", "==", immatriculationNormalisee)
            .limit(1)
            .get();

        if (!doublon.empty) {
            return res.status(409).json({
                message: "Cette immatriculation existe déjà."
            });
        }

        const nouveauVehicule = {
            immatriculation: immatriculation.trim(),
            immatriculationNormalisee,
            marque: marque || "",
            modele: modele || "",
            type,
            carburant,
            capaciteReservoir: capacite,
            kilometrage: km,
            etat: "disponible",
            actif: true,
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp()
        };

        const reference = await db.collection("vehicules")
            .add(nouveauVehicule);

        return res.status(201).json({
            message: "Véhicule ajouté avec succès.",
            vehiculeId: reference.id,
            vehicule: nouveauVehicule
        });

    } catch (error) {
        console.error("Erreur ajout véhicule :", error);

        return res.status(500).json({
            message: "Erreur lors de l'ajout du véhicule."
        });
    }
});

// 2. CONSULTER TOUS LES VEHICULES
router.get("/", async (req, res) => {
    try {
        const estGestionnaire = req.userData.role === "gestionnaire";

        let requete = db.collection("vehicules");

        if (!estGestionnaire) {
            requete = requete.where("actif", "==", true);
        }

        const resultat = await requete.get();

        const vehicules = resultat.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        return res.status(200).json({
            nombre: vehicules.length,
            vehicules
        });

    } catch (error) {
        console.error("Erreur consultation véhicules :", error);

        return res.status(500).json({
            message: "Impossible de récupérer les véhicules."
        });
    }
});

// 3. CONSULTER UN VEHICULE
router.get("/:id", async (req, res) => {
    try {
        const document = await db.collection("vehicules")
            .doc(req.params.id)
            .get();

        if (!document.exists) {
            return res.status(404).json({
                message: "Véhicule introuvable."
            });
        }

        const vehicule = document.data();

        if (!vehicule.actif && req.userData.role !== "gestionnaire") {
            return res.status(404).json({
                message: "Véhicule introuvable."
            });
        }

        return res.status(200).json({
            id: document.id,
            ...vehicule
        });

    } catch (error) {
        console.error("Erreur consultation véhicule :", error);

        return res.status(500).json({
            message: "Impossible de récupérer ce véhicule."
        });
    }
});

// 4. MODIFIER UN VEHICULE
router.patch("/:id", verifierGestionnaire, async (req, res) => {
    try {
        const modifications = {};

        for (const champ of champsAutorises) {
            if (req.body[champ] !== undefined) {
                modifications[champ] = req.body[champ];
            }
        }

        if (Object.keys(modifications).length === 0) {
            return res.status(400).json({
                message: "Aucune modification fournie."
            });
        }

        const reference = db.collection("vehicules").doc(req.params.id);
        const document = await reference.get();

        if (!document.exists) {
            return res.status(404).json({
                message: "Véhicule introuvable."
            });
        }

        if (modifications.immatriculation !== undefined) {
            if (
                typeof modifications.immatriculation !== "string" ||
                !modifications.immatriculation.trim()
            ) {
                return res.status(400).json({
                    message: "Immatriculation invalide."
                });
            }

            const nouvelleImmatriculation =
                normaliserImmatriculation(modifications.immatriculation);

            const doublon = await db.collection("vehicules")
                .where("immatriculationNormalisee", "==", nouvelleImmatriculation)
                .limit(1)
                .get();

            if (doublon.docs.some(doc => doc.id !== req.params.id)) {
                return res.status(409).json({
                    message: "Cette immatriculation est déjà utilisée."
                });
            }

            modifications.immatriculation =
                modifications.immatriculation.trim();

            modifications.immatriculationNormalisee =
                nouvelleImmatriculation;
        }

        if (modifications.capaciteReservoir !== undefined) {
            modifications.capaciteReservoir =
                Number(modifications.capaciteReservoir);

            if (
                !Number.isFinite(modifications.capaciteReservoir) ||
                modifications.capaciteReservoir < 0
            ) {
                return res.status(400).json({
                    message: "Capacité du réservoir invalide."
                });
            }
        }

        if (modifications.kilometrage !== undefined) {
            modifications.kilometrage = Number(modifications.kilometrage);

            if (
                !Number.isFinite(modifications.kilometrage) ||
                modifications.kilometrage < 0
            ) {
                return res.status(400).json({
                    message: "Kilométrage invalide."
                });
            }
        }

        if (
            modifications.etat !== undefined &&
            !["disponible", "maintenance", "hors_service"].includes(modifications.etat)
        ) {
            return res.status(400).json({
                message: "État du véhicule invalide."
            });
        }

        modifications.updatedAt = FieldValue.serverTimestamp();

        await reference.update(modifications);

        return res.status(200).json({
            message: "Véhicule modifié avec succès."
        });

    } catch (error) {
        console.error("Erreur modification véhicule :", error);

        return res.status(500).json({
            message: "Impossible de modifier le véhicule."
        });
    }
});

// 5. DESACTIVER UN VEHICULE
router.patch("/:id/desactiver", verifierGestionnaire, async (req, res) => {
    try {
        const reference = db.collection("vehicules").doc(req.params.id);
        const document = await reference.get();

        if (!document.exists) {
            return res.status(404).json({
                message: "Véhicule introuvable."
            });
        }

        await reference.update({
            actif: false,
            updatedAt: FieldValue.serverTimestamp()
        });

        return res.status(200).json({
            message: "Véhicule désactivé avec succès."
        });

    } catch (error) {
        console.error("Erreur désactivation véhicule :", error);

        return res.status(500).json({
            message: "Impossible de désactiver le véhicule."
        });
    }
});

module.exports = router;