import 'package:flutter/material.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'features/auth/screens/connexion_screen.dart';
import 'features/dashboard/screens/accueil_screen.dart';

// Configuration générale : titre, couleur et premier écran
class MonApp extends StatelessWidget {
  const MonApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Flotte carburant',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(colorSchemeSeed: const Color(0xFF00695C)),
      // Écoute Firebase : connecté ou non ?
      home: StreamBuilder<User?>(
        stream: FirebaseAuth.instance.authStateChanges(),
        builder: (context, etat) {
          if (etat.connectionState == ConnectionState.waiting) {
            return const Scaffold(
              body: Center(child: CircularProgressIndicator()),
            );
          }
          return etat.hasData ? const AccueilScreen() : const ConnexionScreen();
        },
      ),
    );
  }
}