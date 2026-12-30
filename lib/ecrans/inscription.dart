import 'package:flutter/material.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:cloud_firestore/cloud_firestore.dart';

// Écran de création de compte
class EcranInscription extends StatefulWidget {
  const EcranInscription({super.key});

  @override
  State<EcranInscription> createState() => _EcranInscriptionState();
}

class _EcranInscriptionState extends State<EcranInscription> {
  // Clé pour vérifier le formulaire
  final _formKey = GlobalKey<FormState>();
  // Un contrôleur par champ de saisie
  final _nom = TextEditingController();
  final _prenom = TextEditingController();
  final _adresse = TextEditingController();
  final _telephone = TextEditingController();
  final _email = TextEditingController();
  final _motDePasse = TextEditingController();
  // true pendant que Firebase répond
  bool _chargement = false;
  // Rôle choisi dans la liste (valeur par défaut)
  String _role = 'Conducteur';

  @override
  // Libère la mémoire des contrôleurs
  void dispose() {
    for (final c in [_nom, _prenom, _adresse, _telephone, _email, _motDePasse]) {
      c.dispose();
    }
    super.dispose();
  }

  // Un champ réutilisable, pour ne pas répéter le même code 6 fois
  Widget _champ(
    String label,
    TextEditingController controller, {
    TextInputType? clavier,
    bool cache = false,
    // Vérification particulière (email, mot de passe)
    String? Function(String?)? verifier,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: TextFormField(
        controller: controller,
        keyboardType: clavier,
        obscureText: cache,
        decoration: InputDecoration(
          labelText: label,
          border: const OutlineInputBorder(),
        ),
        // Sans vérification particulière, le champ est seulement obligatoire
        validator: verifier ??
            (v) => v == null || v.trim().isEmpty ? 'Champ obligatoire' : null,
      ),
    );
  }

  // Appelée quand on clique sur « S'inscrire »
  Future<void> _sInscrire() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _chargement = true);
    try {
      // Crée le compte dans Firebase Authentication
      final resultat = await FirebaseAuth.instance.createUserWithEmailAndPassword(
        email: _email.text.trim(),
        password: _motDePasse.text,
      );
      await resultat.user?.updateDisplayName('${_prenom.text} ${_nom.text}');
            // Enregistre la fiche : users / identifiant du compte
      await FirebaseFirestore.instance
          .collection('users')
          .doc(resultat.user!.uid)
          .set({
        'nom': _nom.text.trim(),
        'prenom': _prenom.text.trim(),
        'adresse': _adresse.text.trim(),
        'telephone': _telephone.text.trim(),
        'email': _email.text.trim(),
        'role': _role,
      });
      if (!mounted) return; // l'écran a peut-être été fermé
      _message('Compte créé');
      Navigator.pop(context); // retour à la connexion
    } on FirebaseAuthException catch (e) {
      // Traduit les erreurs de Firebase
      if (e.code == 'email-already-in-use') {
        _message('Cet email est déjà utilisé');
      } else if (e.code == 'network-request-failed') {
        _message('Pas de connexion Internet');
      } else {
        _message('Erreur : ${e.code}');
      }
    } finally {
      if (mounted) setState(() => _chargement = false);
    }
  }

  // Affiche un petit message en bas de l'écran
  void _message(String texte) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(texte)));
  }

  @override
  // Construction de l'écran
  Widget build(BuildContext context) {
    return Scaffold(
      // Barre du haut, avec la flèche retour automatique
      appBar: AppBar(title: const Text('Créer un compte')),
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
                  // Les champs demandés par le sujet
                  _champ('Nom', _nom),
                  _champ('Prénom', _prenom),
                  _champ('Adresse', _adresse),
                  _champ('Téléphone', _telephone, clavier: TextInputType.phone),
                  _champ(
                    'Email',
                    _email,
                    clavier: TextInputType.emailAddress,
                    verifier: (v) => v == null || !v.contains('@')
                        ? 'Saisis un email valide'
                        : null,
                  ),
                  _champ(
                    'Mot de passe',
                    _motDePasse,
                    cache: true,
                    verifier: (v) => v == null || v.length < 6
                        ? '6 caractères minimum'
                        : null,
                  ),
                  // Liste déroulante pour choisir le rôle
                  DropdownButtonFormField<String>(
                    initialValue: _role,
                    decoration: const InputDecoration(
                      labelText: 'Rôle',
                      border: OutlineInputBorder(),
                    ),
                    items: const [
                      DropdownMenuItem(value: 'Conducteur', child: Text('Conducteur')),
                      DropdownMenuItem(value: 'Gestionnaire', child: Text('Gestionnaire')),
                    ],
                    // Enregistre le choix et redessine l'écran
                    onChanged: (v) => setState(() => _role = v!),
                  ),
                  const SizedBox(height: 24),
                  // Bouton d'inscription
                  FilledButton(
                    // Bouton désactivé pendant le chargement
                    onPressed: _chargement ? null : _sInscrire,
                    child: Text(_chargement ? 'Patiente...' : "S'inscrire"),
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