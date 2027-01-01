require("dotenv").config();

const readline = require("readline");

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function demander(question) {
    return new Promise(resolve => {
        rl.question(question, resolve);
    });
}

async function testerConnexion() {
    try {
        console.log("\n===== TEST DE CONNEXION GESTIONNAIRE =====\n");

        const email = (await demander("Email du gestionnaire : ")).trim();
        const motDePasse = await demander("Mot de passe : ");

        // 1. Connexion à Firebase Authentication Emulator
        const connexion = await fetch(
            "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    email,
                    password: motDePasse,
                    returnSecureToken: true
                })
            }
        );

        const resultat = await connexion.json();

        if (!connexion.ok) {
            throw new Error(
                resultat.error?.message || "Échec de la connexion."
            );
        }

        console.log("\n1. Connexion Firebase réussie.");

        const token = resultat.idToken;

        // 2. Accès à l'API protégée
        const reponseAPI = await fetch(
            "http://localhost:3000/api/users",
            {
                method: "GET",
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );

        const donnees = await reponseAPI.json();

        if (!reponseAPI.ok) {
            throw new Error(
                donnees.message || "Accès à l'API refusé."
            );
        }

        console.log("2. Authentification du token réussie.");
        console.log("3. Accès à l'API autorisé.");
        console.log("\nUtilisateurs enregistrés :");

        console.log(donnees);

        console.log("\n===== TEST TERMINÉ AVEC SUCCÈS =====");

    } catch (error) {
        console.error("\nÉCHEC DU TEST :", error.message);

    } finally {
        rl.close();
    }
}

testerConnexion();