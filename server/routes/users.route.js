const express = require("express");
const router = express.Router();

const { auth, db } = require("../config/firebase");

const verifierAuthentification = require("../middleware/authentification");
const autoriserRoles = require("../middleware/autorisation");

// Toutes les routes de ce module nécessitent un gestionnaire actif.
router.use(verifierAuthentification);
router.use(autoriserRoles("gestionnaire"));


// ============================================
// 1. CREER UN COMPTE CONDUCTEUR
// ============================================

router.post("/", async (req, res) => {
    try {
        const {
            nom,
            prenom,
            email,
            telephone,
            adresse,
            numeroPermis,
            dateExpirationPermis,
            motDePasse
        } = req.body;

        // Vérification des champs obligatoires
        if (
            !nom || !prenom || !email ||
            !telephone || !motDePasse
        ) {
            return res.status(400).json({
                message: "Veuillez renseigner tous les champs obligatoires."
            });
        }

        if (typeof motDePasse !== "string" || motDePasse.length < 6) {
            return res.status(400).json({
                message: "Le mot de passe doit contenir au moins 6 caractères."
            });
        }

        // Création du compte Firebase Authentication
        const nouvelUtilisateur = await auth.createUser({
            email: email.trim(),
            password: motDePasse,
            displayName: `${prenom} ${nom}`,
            disabled: false
        });

        const uid = nouvelUtilisateur.uid;

        try {
            // Enregistrement du profil dans Firestore
            await db.collection("users").doc(uid).set({
                nom: nom.trim(),
                prenom: prenom.trim(),
                email: email.trim(),
                telephone: telephone.trim(),
                adresse: adresse || "",
                role: "conducteur",
                numeroPermis: numeroPermis || "",
                dateExpirationPermis: dateExpirationPermis
                    ? new Date(dateExpirationPermis)
                    : null,
                actif: true,
                createdAt: new Date(),
                updatedAt: new Date()
            });

        } catch (firestoreError) {
            // Si Firestore échoue, supprimer le compte Auth créé
            await auth.deleteUser(uid);
            throw firestoreError;
        }

        return res.status(201).json({
            message: "Compte conducteur créé avec succès.",
            uid
        });

    } catch (error) {
        console.error("Erreur création conducteur :", error);

        if (error.code === "auth/email-already-exists") {
            return res.status(409).json({
                message: "Cette adresse email est déjà utilisée."
            });
        }

        return res.status(500).json({
            message: "Impossible de créer le compte conducteur."
        });
    }
});


// ============================================
// 2. CONSULTER TOUS LES UTILISATEURS
// ============================================

router.get("/", async (req, res) => {
    try {
        const snapshot = await db.collection("users").get();

        const utilisateurs = snapshot.docs.map(doc => ({
            uid: doc.id,
            ...doc.data()
        }));

        return res.status(200).json(utilisateurs);

    } catch (error) {
        console.error("Erreur récupération utilisateurs :", error);

        return res.status(500).json({
            message: "Impossible de récupérer les utilisateurs."
        });
    }
});


// ============================================
// 3. CONSULTER UN UTILISATEUR
// ============================================

router.get("/:uid", async (req, res) => {
    try {
        const userDoc = await db
            .collection("users")
            .doc(req.params.uid)
            .get();

        if (!userDoc.exists) {
            return res.status(404).json({
                message: "Utilisateur introuvable."
            });
        }

        return res.status(200).json({
            uid: userDoc.id,
            ...userDoc.data()
        });

    } catch (error) {
        console.error("Erreur récupération utilisateur :", error);

        return res.status(500).json({
            message: "Impossible de récupérer cet utilisateur."
        });
    }
});


// ============================================
// 4. ACTIVER OU DESACTIVER UN CONDUCTEUR
// ============================================

router.patch("/:uid/statut", async (req, res) => {
    try {
        const { actif } = req.body;
        const uid = req.params.uid;

        if (typeof actif !== "boolean") {
            return res.status(400).json({
                message: "Le champ actif doit être un booléen."
            });
        }

        const userRef = db.collection("users").doc(uid);
        const userDoc = await userRef.get();

        if (!userDoc.exists) {
            return res.status(404).json({
                message: "Utilisateur introuvable."
            });
        }

        const userData = userDoc.data();

        if (userData.role !== "conducteur") {
            return res.status(403).json({
                message: "Cette opération concerne uniquement les conducteurs."
            });
        }

        // Modifier également le statut dans Firebase Authentication
        await auth.updateUser(uid, {
            disabled: !actif
        });

        await userRef.update({
            actif,
            updatedAt: new Date()
        });

        return res.status(200).json({
            message: actif
                ? "Conducteur activé."
                : "Conducteur désactivé."
        });

    } catch (error) {
        console.error("Erreur modification statut :", error);

        return res.status(500).json({
            message: "Impossible de modifier le statut du conducteur."
        });
    }
});


module.exports = router;