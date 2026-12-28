import 'package:flutter/material.dart';
import 'package:firebase_auth/firebase_auth.dart';

// Écran privé : visible seulement quand on est connecté
class EcranAccueil extends StatelessWidget {
  const EcranAccueil({super.key});

  @override
  Widget build(BuildContext context) {
    // L'utilisateur actuellement connecté
    final utilisateur = FirebaseAuth.instance.currentUser;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Accueil'),
        actions: [
          // Bouton de déconnexion
          IconButton(
            icon: const Icon(Icons.logout),
            tooltip: 'Se déconnecter',
            onPressed: () => FirebaseAuth.instance.signOut(),
          ),
        ],
      ),
      body: Center(child: Text('Bienvenue ${utilisateur?.email ?? ''}')),
    );
  }
}