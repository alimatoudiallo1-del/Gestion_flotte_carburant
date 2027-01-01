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
const conducteur = autoriserRoles("conducteur");

// Vérification des nombres positifs
function nombreValide(valeur) {
    return Number.isFinite(Number(valeur)) && Number(valeur) > 0;
}

// 1. SOUMETTRE UN BON DE CARBURANT
router.post("/", conducteur, async (req, res) => {
    try {
        const {
            numeroBon,
            dateHeure,
            vehiculeId,
            affectationId,
            stationId,
            typeCarburant,
            litres,
            prixUnitaire,
            kilometrage,
            imageUrl
        } = req.body;

        if (
            !vehiculeId ||
            !affectationId ||
            !stationId ||
            !typeCarburant ||
            !dateHeure ||
            !imageUrl
        ) {
            return res.status(400).json({
                message: "Certains champs obligatoires sont manquants."
            });
        }

        if (
            !nombreValide(litres) ||
            !nombreValide(prixUnitaire) ||
            !Number.isFinite(Number(kilometrage)) ||
            Number(kilometrage) < 0
        ) {
            return res.status(400).json({
                message: "Les quantités, prix ou kilométrage sont invalides."
            });
        }

        const date = new Date(dateHeure);

        if (Number.isNaN(date.getTime())) {
            return res.status(400).json({
                message: "La date du plein est invalide."
            });
        }

        // Vérifier que l'image provient de notre espace Cloudinary
        const image = new URL(imageUrl);
        const cloudName = process.env.CLOUDINARY_CLOUD_NAME;

        if (
            image.protocol !== "https:" ||
            image.hostname !== "res.cloudinary.com" ||
            !image.pathname.includes(`/${cloudName}/image/upload/`) ||
            !image.pathname.includes(`/tickets_carburant/${req.user.uid}/`)
        ) {
            return res.status(400).json({
                message: "L'image du ticket n'est pas valide."
            });
        }

        const conducteurId = req.user.uid;

        const vehiculeRef = db.collection("vehicules").doc(vehiculeId);
        const stationRef = db.collection("stations").doc(stationId);
        const affectationRef = db.collection("affectations").doc(affectationId);
        const bonRef = db.collection("bons_carburant").doc();

        const montant = Number(
            (Number(litres) * Number(prixUnitaire)).toFixed(2)
        );

        await db.runTransaction(async transaction => {

            const vehiculeDoc = await transaction.get(vehiculeRef);
            const stationDoc = await transaction.get(stationRef);
            const affectationDoc = await transaction.get(affectationRef);

            if (!vehiculeDoc.exists || !stationDoc.exists || !affectationDoc.exists) {
                throw new Error("DONNEE_INTROUVABLE");
            }

            const vehicule = vehiculeDoc.data();
            const station = stationDoc.data();
            const affectation = affectationDoc.data();

            if (!vehicule.actif || vehicule.etat !== "disponible") {
                throw new Error("VEHICULE_INDISPONIBLE");
            }

            if (!station.actif) {
                throw new Error("STATION_INACTIVE");
            }

            if (
                affectation.conducteurId !== conducteurId ||
                affectation.vehiculeId !== vehiculeId ||
                affectation.dateFin !== null
            ) {
                throw new Error("AFFECTATION_INVALIDE");
            }

           const typeCarburantNormalise = String(typeCarburant).trim().toLowerCase();

const carburantsStation = (station.carburants || [])
    .map(c => String(c).trim().toLowerCase());

const carburantVehicule = String(vehicule.carburant || "")
    .trim()
    .toLowerCase();

if (!carburantsStation.includes(typeCarburantNormalise)) {
    throw new Error("CARBURANT_NON_DISPONIBLE");
}

if (carburantVehicule && carburantVehicule !== typeCarburantNormalise) {
    throw new Error("CARBURANT_INCOMPATIBLE");
}

            if (
                vehicule.capaciteReservoir > 0 &&
                Number(litres) > vehicule.capaciteReservoir
            ) {
                throw new Error("CAPACITE_DEPASSEE");
            }

            if (Number(kilometrage) < Number(vehicule.kilometrage || 0)) {
                throw new Error("KILOMETRAGE_INCOHERENT");
            }

            const nouveauBon = {
                numeroBon: numeroBon ? String(numeroBon).trim() : null,
                dateHeure: Timestamp.fromDate(date),
                vehiculeId,
                conducteurId,
                affectationId,
                stationId,
                typeCarburant,
                litres: Number(litres),
                prixUnitaire: Number(prixUnitaire),
                montant,
                kilometrage: Number(kilometrage),
                imageUrl,
                soumisPar: conducteurId,
                dateSoumission: FieldValue.serverTimestamp(),
                statutValidation: "en_attente",
                validePar: null,
                dateValidation: null,
                motifRejet: null,
                createdAt: FieldValue.serverTimestamp(),
                updatedAt: FieldValue.serverTimestamp()
            };

            transaction.set(bonRef, nouveauBon);
        });

        return res.status(201).json({
            message: "Bon de carburant soumis avec succès.",
            bonId: bonRef.id,
            montant,
            statut: "en_attente"
        });

    } catch (error) {
        console.error("Erreur soumission bon :", error);

        const erreurs = {
            DONNEE_INTROUVABLE: [404, "Véhicule, station ou affectation introuvable."],
            VEHICULE_INDISPONIBLE: [400, "Ce véhicule n'est pas disponible."],
            STATION_INACTIVE: [400, "Cette station est inactive."],
            AFFECTATION_INVALIDE: [403, "Ce véhicule ne vous est pas affecté."],
            CARBURANT_NON_DISPONIBLE: [400, "Ce carburant n'est pas proposé par cette station."],
            CARBURANT_INCOMPATIBLE: [400, "Ce carburant ne correspond pas au véhicule."],
            CAPACITE_DEPASSEE: [400, "La quantité dépasse la capacité du réservoir."],
            KILOMETRAGE_INCOHERENT: [400, "Le kilométrage est inférieur au dernier kilométrage enregistré."]
        };

        if (erreurs[error.message]) {
            const [status, message] = erreurs[error.message];
            return res.status(status).json({ message });
        }

        return res.status(500).json({
            message: "Impossible de soumettre le bon de carburant."
        });
    }
});

// 2. CONSULTER LES BONS
router.get("/", async (req, res) => {
    try {
        let requete = db.collection("bons_carburant");

        if (req.userData.role === "conducteur") {
            requete = requete.where("conducteurId", "==", req.user.uid);
        }

        const resultat = await requete.get();

        const bons = resultat.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        bons.sort((a, b) => {
            const dateA = a.dateSoumission?.toMillis?.() || 0;
            const dateB = b.dateSoumission?.toMillis?.() || 0;
            return dateB - dateA;
        });

        return res.status(200).json({
            nombre: bons.length,
            bons
        });

    } catch (error) {
        console.error("Erreur consultation bons :", error);

        return res.status(500).json({
            message: "Impossible de récupérer les bons."
        });
    }
});

// 3. CONSULTER UN BON
router.get("/:id", async (req, res) => {
    try {
        const document = await db.collection("bons_carburant")
            .doc(req.params.id)
            .get();

        if (!document.exists) {
            return res.status(404).json({
                message: "Bon introuvable."
            });
        }

        const bon = document.data();

        if (
            req.userData.role === "conducteur" &&
            bon.conducteurId !== req.user.uid
        ) {
            return res.status(403).json({
                message: "Accès interdit."
            });
        }

        return res.status(200).json({
            id: document.id,
            ...bon
        });

    } catch (error) {
        console.error("Erreur consultation bon :", error);

        return res.status(500).json({
            message: "Impossible de récupérer ce bon."
        });
    }
});

// 4. VALIDER UN BON
router.patch("/:id/valider", gestionnaire, async (req, res) => {
    try {
        const bonRef = db.collection("bons_carburant").doc(req.params.id);

        await db.runTransaction(async transaction => {

            const bonDoc = await transaction.get(bonRef);

            if (!bonDoc.exists) {
                throw new Error("BON_INTROUVABLE");
            }

            const bon = bonDoc.data();

            if (bon.statutValidation !== "en_attente") {
                throw new Error("BON_DEJA_TRAITE");
            }

            const vehiculeRef = db.collection("vehicules").doc(bon.vehiculeId);
            const vehiculeDoc = await transaction.get(vehiculeRef);

            if (!vehiculeDoc.exists) {
                throw new Error("VEHICULE_INTROUVABLE");
            }

            const vehicule = vehiculeDoc.data();

            if (bon.kilometrage < Number(vehicule.kilometrage || 0)) {
                throw new Error("KILOMETRAGE_INCOHERENT");
            }

            transaction.update(bonRef, {
                statutValidation: "valide",
                validePar: req.user.uid,
                dateValidation: FieldValue.serverTimestamp(),
                motifRejet: null,
                updatedAt: FieldValue.serverTimestamp()
            });

            transaction.update(vehiculeRef, {
                kilometrage: bon.kilometrage,
                updatedAt: FieldValue.serverTimestamp()
            });
        });

        return res.status(200).json({
            message: "Bon validé avec succès."
        });

    } catch (error) {
        console.error("Erreur validation bon :", error);

        const erreurs = {
            BON_INTROUVABLE: [404, "Bon introuvable."],
            BON_DEJA_TRAITE: [400, "Ce bon a déjà été traité."],
            VEHICULE_INTROUVABLE: [404, "Véhicule introuvable."],
            KILOMETRAGE_INCOHERENT: [400, "Le kilométrage du bon est inférieur au kilométrage actuel du véhicule."]
        };

        if (erreurs[error.message]) {
            const [status, message] = erreurs[error.message];
            return res.status(status).json({ message });
        }

        return res.status(500).json({
            message: "Impossible de valider le bon."
        });
    }
});

// 5. REJETER UN BON
router.patch("/:id/rejeter", gestionnaire, async (req, res) => {
    try {
        const { motifRejet } = req.body;

        if (
            typeof motifRejet !== "string" ||
            !motifRejet.trim()
        ) {
            return res.status(400).json({
                message: "Le motif du rejet est obligatoire."
            });
        }

        const bonRef = db.collection("bons_carburant").doc(req.params.id);

        await db.runTransaction(async transaction => {

            const document = await transaction.get(bonRef);

            if (!document.exists) {
                throw new Error("BON_INTROUVABLE");
            }

            if (document.data().statutValidation !== "en_attente") {
                throw new Error("BON_DEJA_TRAITE");
            }

            transaction.update(bonRef, {
                statutValidation: "rejete",
                motifRejet: motifRejet.trim(),
                validePar: req.user.uid,
                dateValidation: FieldValue.serverTimestamp(),
                updatedAt: FieldValue.serverTimestamp()
            });
        });

        return res.status(200).json({
            message: "Bon rejeté avec succès."
        });

    } catch (error) {
        console.error("Erreur rejet bon :", error);

        if (error.message === "BON_INTROUVABLE") {
            return res.status(404).json({
                message: "Bon introuvable."
            });
        }

        if (error.message === "BON_DEJA_TRAITE") {
            return res.status(400).json({
                message: "Ce bon a déjà été traité."
            });
        }

        return res.status(500).json({
            message: "Impossible de rejeter le bon."
        });
    }
});

module.exports = router;