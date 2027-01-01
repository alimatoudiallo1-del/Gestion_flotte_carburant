require("dotenv").config();

const readline = require("readline");
const { auth, db } = require("../config/firebase");
const { FieldValue } = require("firebase-admin/firestore");

// Vérifier que nous utilisons bien les émulateurs
if (
    process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8080" ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST !== "127.0.0.1:9099"
) {
    console.error("ERREUR : les émulateurs Firebase ne sont pas correctement configurés.");
    process.exit(1);
}

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function demander(question) {
    return new Promise(resolve => {
        rl.question(question, resolve);
    });
}

async function creerGestionnaire() {
    let nouvelUtilisateur;

    try {
        console.log("\n===== INITIALISATION DU GESTIONNAIRE =====\n");

        const nom = (await demander("Nom : ")).trim();
        const prenom = (await demander("Prénom : ")).trim();
        const email = (await demander("Adresse email : ")).trim();
        const telephone = (await demander("Téléphone : ")).trim();
        const motDePasse = await demander("Mot de passe : ");

        if (!nom || !prenom || !email || !telephone || !motDePasse) {
            throw new Error("Tous les champs sont obligatoires.");
        }

        if (motDePasse.length < 6) {
            throw new Error("Le mot de passe doit contenir au moins 6 caractères.");
        }

        // Vérifier qu'aucun gestionnaire n'existe déjà
        const gestionnaires = await db
            .collection("users")
            .where("role", "==", "gestionnaire")
            .get();

        if (!gestionnaires.empty) {
            throw new Error("Un gestionnaire existe déjà. Initialisation annulée.");
        }

        // Créer le compte Firebase Authentication
        nouvelUtilisateur = await auth.createUser({
            email,
            password: motDePasse,
            displayName: `${prenom} ${nom}`,
            disabled: false
        });

        // Créer son profil Firestore
        await db.collection("users").doc(nouvelUtilisateur.uid).set({
            nom,
            prenom,
            email,
            telephone,
            adresse: "",
            role: "gestionnaire",
            actif: true,
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp()
        });

        console.log("\n========================================");
        console.log("GESTIONNAIRE CREE AVEC SUCCES !");
        console.log("========================================");
        console.log("UID :", nouvelUtilisateur.uid);
        console.log("Email :", email);
        console.log("Rôle : gestionnaire");
        console.log("========================================\n");

    } catch (error) {
        console.error("\nErreur :", error.message);

        // Supprimer le compte Auth si Firestore a échoué
        if (nouvelUtilisateur) {
            try {
                await auth.deleteUser(nouvelUtilisateur.uid);
                console.log("Le compte Authentication créé a été supprimé.");
            } catch (suppressionError) {
                console.error("Attention : impossible de supprimer le compte Auth :", suppressionError.message);
            }
        }

    } finally {
        rl.close();
    }
}

creerGestionnaire();