function autoriserRoles(...rolesAutorises) {

    return (req, res, next) => {

        // Vérifier que l'utilisateur est authentifié
        if (!req.user || !req.userData) {
            return res.status(401).json({
                message: "Authentification requise."
            });
        }

        // Vérifier le rôle de l'utilisateur
        if (!rolesAutorises.includes(req.userData.role)) {
            return res.status(403).json({
                message: "Vous n'avez pas les autorisations nécessaires."
            });
        }

        next();
    };
}

module.exports = autoriserRoles;