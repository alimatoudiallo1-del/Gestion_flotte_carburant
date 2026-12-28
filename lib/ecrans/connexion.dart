import 'package:flutter/material.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'inscription.dart';

// Écran de connexion. StatefulWidget : son affichage peut changer
class EcranConnexion extends StatefulWidget {
  const EcranConnexion({super.key});

  @override
  State<EcranConnexion> createState() => _EcranConnexionState();
}

// Contient les données et l'affichage de l'écran
class _EcranConnexionState extends State<EcranConnexion> {
  // Sert à vérifier tout le formulaire d'un coup
  final _formKey = GlobalKey<FormState>();
  // Les contrôleurs récupèrent le texte saisi
  final _email = TextEditingController();
  final _motDePasse = TextEditingController();
  bool _cache = true; // mot de passe masqué ?

  @override
  // Libère la mémoire quand l'écran est fermé
  void dispose() {
    _email.dispose();
    _motDePasse.dispose();
    super.dispose();
  }

  // Appelée quand on clique sur « Se connecter »
  Future<void> _seConnecter() async {
    if (!_formKey.currentState!.validate()) return;
    try {
      await FirebaseAuth.instance.signInWithEmailAndPassword(
        email: _email.text.trim(),
        password: _motDePasse.text,
      );
      // Rien d'autre : main.dart affiche l'accueil tout seul
    } on FirebaseAuthException catch (e) {
      if (!mounted) return;
      var texte = 'Erreur : ${e.code}';
      if (e.code == 'invalid-credential') texte = 'Email ou mot de passe incorrect';
      if (e.code == 'network-request-failed') texte = 'Pas de connexion Internet';
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(texte)));
    }
  }

  @override
  // Construction de l'écran
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        // Permet de défiler si le clavier cache l'écran
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          // Limite la largeur sur les grands écrans
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 400),
            child: Form(
              key: _formKey,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                // Column : les éléments sont placés les uns sous les autres
                children: [
                  // Logo et titre
                  const Icon(Icons.local_gas_station, size: 72),
                  const SizedBox(height: 8),
                  const Text(
                    'Flotte carburant',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 26, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 32),
                  // Champ email
                  TextFormField(
                    controller: _email,
                    keyboardType: TextInputType.emailAddress,
                    decoration: const InputDecoration(
                      labelText: 'Email',
                      border: OutlineInputBorder(),
                    ),
                    // Renvoie un message si c'est faux, null si c'est correct
                    validator: (v) => v == null || !v.contains('@')
                        ? 'Saisis un email valide'
                        : null,
                  ),
                  const SizedBox(height: 16),
                  TextFormField(
                    // Champ mot de passe
                    controller: _motDePasse,
                    obscureText: _cache,
                    decoration: InputDecoration(
                      labelText: 'Mot de passe',
                      border: const OutlineInputBorder(),
                      // L'œil : setState redessine l'écran après le changement
                      suffixIcon: IconButton(
                        icon: Icon(_cache ? Icons.visibility : Icons.visibility_off),
                        onPressed: () => setState(() => _cache = !_cache),
                      ),
                    ),
                    validator: (v) => v == null || v.length < 6
                        ? '6 caractères minimum'
                        : null,
                  ),
                  const SizedBox(height: 24),
                  // Bouton principal
                  FilledButton(
                    onPressed: _seConnecter,
                    child: const Text('Se connecter'),
                  ),
                  // Lien vers l'inscription : push ouvre la nouvelle page par-dessus
                  TextButton(
                    onPressed: () => Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => const EcranInscription()),
                    ),
                    child: const Text('Créer un compte'),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}