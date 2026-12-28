// Les outils d'interface de Flutter, puis notre écran de connexion
import 'package:flutter/material.dart';
import 'ecrans/connexion.dart';

// Point de départ : lance l'application
void main() => runApp(const MonApp());

// StatelessWidget : un widget qui ne change pas
class MonApp extends StatelessWidget {
  const MonApp({super.key});

  @override
  // build décrit ce qui doit être affiché
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Flotte carburant',
      // Cache le bandeau « DEBUG »
      debugShowCheckedModeBanner: false,
      // Couleur principale de l'application
      theme: ThemeData(colorSchemeSeed: const Color(0xFF00695C)),
      // Premier écran affiché
      home: const EcranConnexion(),
    );
  }
}
