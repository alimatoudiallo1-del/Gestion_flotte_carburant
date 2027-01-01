const express = require("express");
const { db } = require("../config/firebase");
const { FieldValue } = require("firebase-admin/firestore");

const verifierAuthentification = require("../middleware/authentification");
const autoriserRoles = require("../middleware/autorisation");

const router = express.Router();

router.use(verifierAuthentification);

const gestionnaire = autoriserRoles("gestionnaire");

// 1. AJOUTER UNE STATION
router.post("/", gestionnaire, async (req, res) => {
    try {
        const { nom, ville, adresse, contact, carburants } = req.body;

        if (
            typeof nom !== "string" || !nom.trim() ||
            typeof ville !== "string" || !ville.trim() ||
            typeof adresse !== "string" || !adresse.trim() ||
            !Array.isArray(carburants) || carburants.length === 0 ||
            !carburants.every(c => typeof c === "string" && c.trim())
        ) {
            return res.status(400).json({
                message: "Veuillez renseigner le nom, la ville, l'adresse et les carburants."
            });
        }

        const station = {
            nom: nom.trim(),
            ville: ville.trim(),
            adresse: adresse.trim(),
            contact: typeof contact === "string" ? contact.trim() : "",
            carburants: [...new Set(carburants.map(c => c.trim().toLowerCase()))],
            actif: true,
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp()
        };

        const reference = await db.collection("stations").add(station);

        return res.status(201).json({
            message: "Station ajoutée avec succès.",
            stationId: reference.id,
            station
        });

    } catch (error) {
        console.error("Erreur ajout station :", error);
        return res.status(500).json({
            message: "Impossible d'ajouter la station."
        });
    }
});

// 2. LISTER LES STATIONS
router.get("/", async (req, res) => {
    try {
        let requete = db.collection("stations");

        if (req.userData.role !== "gestionnaire") {
            requete = requete.where("actif", "==", true);
        }

        const resultat = await requete.get();

        const stations = resultat.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        return res.status(200).json({
            nombre: stations.length,
            stations
        });

    } catch (error) {
        console.error("Erreur liste stations :", error);
        return res.status(500).json({
            message: "Impossible de récupérer les stations."
        });
    }
});

// 3. CONSULTER UNE STATION
router.get("/:id", async (req, res) => {
    try {
        const document = await db.collection("stations")
            .doc(req.params.id)
            .get();

        if (!document.exists) {
            return res.status(404).json({
                message: "Station introuvable."
            });
        }

        const station = document.data();

        if (!station.actif && req.userData.role !== "gestionnaire") {
            return res.status(404).json({
                message: "Station introuvable."
            });
        }

        return res.status(200).json({
            id: document.id,
            ...station
        });

    } catch (error) {
        console.error("Erreur consultation station :", error);
        return res.status(500).json({
            message: "Impossible de récupérer cette station."
        });
    }
});

// 4. MODIFIER UNE STATION
router.patch("/:id", gestionnaire, async (req, res) => {
    try {
        const champsAutorises = [
            "nom",
            "ville",
            "adresse",
            "contact",
            "carburants"
        ];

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

        for (const champ of ["nom", "ville", "adresse"]) {
            if (
                modifications[champ] !== undefined &&
                (typeof modifications[champ] !== "string" ||
                    !modifications[champ].trim())
            ) {
                return res.status(400).json({
                    message: `Le champ ${champ} est invalide.`
                });
            }

            if (modifications[champ] !== undefined) {
                modifications[champ] = modifications[champ].trim();
            }
        }

        if (modifications.contact !== undefined) {
            if (typeof modifications.contact !== "string") {
                return res.status(400).json({
                    message: "Le contact doit être une chaîne de caractères."
                });
            }
            modifications.contact = modifications.contact.trim();
        }

        if (modifications.carburants !== undefined) {
            if (
                !Array.isArray(modifications.carburants) ||
                modifications.carburants.length === 0 ||
                !modifications.carburants.every(
                    c => typeof c === "string" && c.trim()
                )
            ) {
                return res.status(400).json({
                    message: "La liste des carburants est invalide."
                });
            }

            modifications.carburants = [
                ...new Set(modifications.carburants.map(
                    c => c.trim().toLowerCase()
                ))
            ];
        }

        const reference = db.collection("stations").doc(req.params.id);
        const document = await reference.get();

        if (!document.exists) {
            return res.status(404).json({
                message: "Station introuvable."
            });
        }

        modifications.updatedAt = FieldValue.serverTimestamp();

        await reference.update(modifications);

        return res.status(200).json({
            message: "Station modifiée avec succès."
        });

    } catch (error) {
        console.error("Erreur modification station :", error);
        return res.status(500).json({
            message: "Impossible de modifier la station."
        });
    }
});

// 5. DESACTIVER UNE STATION
router.patch("/:id/desactiver", gestionnaire, async (req, res) => {
    try {
        const reference = db.collection("stations").doc(req.params.id);
        const document = await reference.get();

        if (!document.exists) {
            return res.status(404).json({
                message: "Station introuvable."
            });
        }

        await reference.update({
            actif: false,
            updatedAt: FieldValue.serverTimestamp()
        });

        return res.status(200).json({
            message: "Station désactivée avec succès."
        });

    } catch (error) {
        console.error("Erreur désactivation station :", error);
        return res.status(500).json({
            message: "Impossible de désactiver la station."
        });
    }
});

module.exports = router;