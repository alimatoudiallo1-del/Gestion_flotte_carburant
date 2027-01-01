class DatabaseTables {
  static const String users = 'users';
  static const String conducteurs = 'conducteurs';
  static const String vehicules = 'vehicules';
  static const String stations = 'stations';
  static const String affectations = 'affectations';
  static const String bonsCarburant = 'bons_carburant';
  static const String synchronisations = 'synchronisations';
}

class DatabaseConstants {
  static const int databaseVersion = 1;
  static const String databaseName = 'gestion_flotte.db';

  // Statuts de synchronisation
  static const String syncPending = 'en_attente';
  static const String syncCompleted = 'synchronise';
  static const String syncError = 'erreur';

  // Statuts de validation des bons
  static const String bonDraft = 'brouillon';
  static const String bonPending = 'en_attente';
  static const String bonValidated = 'valide';
  static const String bonRejected = 'rejete';
}