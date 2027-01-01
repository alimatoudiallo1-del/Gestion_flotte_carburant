const { auth, db } = require("../config/firebase");

async function verifierAuthentification(req, res, next) {
    try {
        // Récupérer le token envoyé par Flutter
        const authorization = req.headers.authorization;

        if (!authorization || !authorization.startsWith("Bearer ")) {
            return res.status(401).json({
                message: "Authentification requise."
            });
        }

        const token = authorization.substring(7).trim();

        if (!token) {
            return res.status(401).json({
                message: "Token manquant."
            });
        }

        // Vérifier le token Firebase
        const decodedToken = await auth.verifyIdToken(token);

        // Vérifier l'existence et l'état du compte dans Firestore
        const userDoc = await db
            .collection("users")
            .doc(decodedToken.uid)
            .get();

        if (!userDoc.exists || userDoc.data().actif !== true) {
            return res.status(403).json({
                message: "Compte inexistant ou désactivé."
            });
        }

        // Mettre les informations à disposition des routes
        req.user = decodedToken;
        req.userData = userDoc.data();

        next();

    } catch (error) {
        console.error("Erreur d'authentification :", error.message);

        return res.status(401).json({
            message: "Session invalide ou expirée."
        });
    }
}

module.exports = verifierAuthentification;