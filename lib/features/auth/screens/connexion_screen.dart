import 'package:flutter/material.dart';
import 'package:firebase_auth/firebase_auth.dart';

class ConnexionScreen extends StatefulWidget {
  const ConnexionScreen({super.key});

  @override
  State<ConnexionScreen> createState() => _ConnexionScreenState();
}

class _ConnexionScreenState extends State<ConnexionScreen> {
  final _formKey = GlobalKey<FormState>(); // vérifie le formulaire
  final _email = TextEditingController();
  final _motDePasse = TextEditingController();
  bool _cache = true; // mot de passe masqué ?
  bool _chargement = false; // en attente de Firebase ?

  @override
  void dispose() {
    _email.dispose();
    _motDePasse.dispose();
    super.dispose();
  }

  // Appelée quand on clique sur « Se connecter »
  Future<void> _seConnecter() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _chargement = true);
    try {
      await FirebaseAuth.instance.signInWithEmailAndPassword(
        email: _email.text.trim(),
        password: _motDePasse.text,
      );
      // app.dart affiche l'accueil tout seul
    } on FirebaseAuthException catch (e) {
      if (!mounted) return;
      var texte = 'Erreur : ${e.code}';
      if (e.code == 'invalid-credential') texte = 'Email ou mot de passe incorrect';
      if (e.code == 'network-request-failed') texte = 'Pas de connexion Internet';
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(texte)));
    } finally {
      if (mounted) setState(() => _chargement = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 400),
            child: Form(
              key: _formKey,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Icon(Icons.local_gas_station, size: 72),
                  const Text(
                    'Flotte carburant',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 26, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 32),
                  TextFormField(
                    controller: _email,
                    keyboardType: TextInputType.emailAddress,
                    decoration: const InputDecoration(
                      labelText: 'Email',
                      border: OutlineInputBorder(),
                    ),
                    validator: (v) => v == null || !v.contains('@')
                        ? 'Saisis un email valide'
                        : null,
                  ),
                  const SizedBox(height: 16),
                  TextFormField(
                    controller: _motDePasse,
                    obscureText: _cache,
                    decoration: InputDecoration(
                      labelText: 'Mot de passe',
                      border: const OutlineInputBorder(),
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
                  FilledButton(
                    onPressed: _chargement ? null : _seConnecter,
                    child: Text(_chargement ? 'Patiente...' : 'Se connecter'),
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