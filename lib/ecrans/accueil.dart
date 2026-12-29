import 'package:flutter/material.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:cloud_firestore/cloud_firestore.dart';

// Écran privé : visible seulement quand on est connecté
class EcranAccueil extends StatelessWidget {
  const EcranAccueil({super.key});

  @override
  Widget build(BuildContext context) {
    // L'utilisateur actuellement connecté
    final utilisateur = FirebaseAuth.instance.currentUser!;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Accueil'),
        actions: [
          IconButton(
            icon: const Icon(Icons.logout),
            tooltip: 'Se déconnecter',
            onPressed: () => FirebaseAuth.instance.signOut(),
          ),
        ],
      ),
      // Écoute la fiche : l'écran se met à jour quand elle change
      body: StreamBuilder<DocumentSnapshot<Map<String, dynamic>>>(
        stream: FirebaseFirestore.instance
            .collection('users')
            .doc(utilisateur.uid)
            .snapshots(),
        builder: (context, etat) {
          // Cas 1 : erreur
          if (etat.hasError) {
            return const Center(child: Text('Impossible de lire le profil'));
          }
          // Cas 2 : chargement
          if (!etat.hasData) {
            return const Center(child: CircularProgressIndicator());
          }
          // Cas 3 : pas de fiche (ancien compte)
          final fiche = etat.data!.data();
          if (fiche == null) {
            return Center(child: Text('Bienvenue ${utilisateur.email}'));
          }
          // Cas 4 : on affiche le nom et le rôle
          return Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  'Bienvenue ${fiche['prenom']} ${fiche['nom']}',
                  style: const TextStyle(fontSize: 22),
                ),
                const SizedBox(height: 8),
                Chip(label: Text('${fiche['role']}')),
              ],
            ),
          );
        },
      ),
    );
  }
}