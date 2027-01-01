// 1. Chargement des variables d'environnement
require("dotenv").config();

// 2. Importation des dependances
const express = require("express");
const cors = require("cors");

// 3. Importation des configurations
const { auth, db } = require("./config/firebase");
const cloudinary = require("./config/cloudinary");
const verifierAuthentification = require("./middleware/authentification");
const autoriserRoles = require("./middleware/autorisation");
const usersRoutes = require("./routes/users.route");
const vehiculesRoutes = require("./routes/vehicules.routes");
const stationsRoutes = require("./routes/stations.routes");
const affectationsRoutes = require("./routes/affectations.routes");
const bonsRoutes = require("./routes/bons.routes");

// 4. Creation du serveur Express
const app = express();

app.use(cors());
app.use(express.json());
app.use("/api/users", usersRoutes);
app.use("/api/vehicules", vehiculesRoutes);
app.use("/api/stations", stationsRoutes);
app.use("/api/affectations", affectationsRoutes);
app.use("/api/bons", bonsRoutes);


// 6. Route de generation de signature Cloudinary
app.post(
    "/api/cloudinary/signature",
    verifierAuthentification,
    autoriserRoles("conducteur"),
    async (req, res) => {

        try {
            const uid = req.user.uid;

            const timestamp = Math.floor(Date.now() / 1000);

            const folder = `tickets_carburant/${uid}`;
            const uploadPreset = "tickets_carburant_signed";

            const paramsToSign = {
                timestamp,
                folder,
                upload_preset: uploadPreset
            };

            const signature = cloudinary.utils.api_sign_request(
                paramsToSign,
                process.env.CLOUDINARY_API_SECRET
            );

            return res.status(200).json({
                signature,
                timestamp,
                apiKey: process.env.CLOUDINARY_API_KEY,
                cloudName: process.env.CLOUDINARY_CLOUD_NAME,
                folder,
                uploadPreset
            });

        } catch (error) {

            console.error("Erreur de signature :", error);

            return res.status(500).json({
                message: "Impossible de générer la signature."
            });
        }
    }
);

// 7. Route de verification du serveur
app.get("/", (req, res) => {
    res.status(200).json({
        message: "API de gestion de flotte operationnelle."
    });
});

// 8. Demarrage du serveur
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Serveur demarre sur http://localhost:${PORT}`);
});