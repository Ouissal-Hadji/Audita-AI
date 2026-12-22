-- ---------------------------------------------------------------------------
-- Vérification des règles comptables, à jouer sur une base PostgreSQL.
--
--   psql "$DATABASE_URL" -f db/accounting-check.sql
--
-- Le script crée un dossier de test, deux écritures validées, puis tente
-- exactement ce qui doit être refusé : un numéro en double, une écriture dans
-- un mois verrouillé, la modification et la suppression d'une écriture
-- validée, l'ajout d'une ligne à une écriture validée. Chaque refus attendu
-- apparaît en ERROR dans la sortie ; c'est le résultat correct.
--
-- Les identifiants sont fixes : rejouer le script sur la même base échoue sur
-- les clés primaires. Utilisez une base de test, ou supprimez d'abord le
-- dossier 2222… (la suppression en cascade enlève exercices, écritures,
-- lignes et périodes).
--
-- Le DDL n'est pas répété ici : il est appliqué par l'application au démarrage
-- (src/lib/acc/schema.mjs). Ce script suppose les tables déjà présentes.
-- ---------------------------------------------------------------------------
\echo === 0. prerequisites
CREATE TABLE IF NOT EXISTS users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE NOT NULL, password_hash text NOT NULL, full_name text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
\echo === 1. schema applied above
INSERT INTO users (id, email, password_hash, full_name) VALUES ('11111111-1111-1111-1111-111111111111','test@audita.dz','hash','Test User') ON CONFLICT (id) DO NOTHING;
\echo === 2. dossier / exercice / journal
INSERT INTO acc_dossiers (id, user_id, raison_sociale) VALUES ('22222222-2222-2222-2222-222222222222','11111111-1111-1111-1111-111111111111','SARL Nour');
INSERT INTO acc_exercices (id, dossier_id, libelle, date_debut, date_fin) VALUES ('33333333-3333-3333-3333-333333333333','22222222-2222-2222-2222-222222222222','2026','2026-01-01','2026-12-31');
INSERT INTO acc_journaux (id, dossier_id, code, libelle_fr, type) VALUES ('44444444-4444-4444-4444-444444444444','22222222-2222-2222-2222-222222222222','VE','Ventes','vente');
\echo === 3. ecriture 1 (brouillon) + lignes
INSERT INTO acc_ecritures (id, dossier_id, exercice_id, journal_id, date_ecriture, libelle) VALUES ('55555555-5555-5555-5555-555555555555','22222222-2222-2222-2222-222222222222','33333333-3333-3333-3333-333333333333','44444444-4444-4444-4444-444444444444','2026-01-15','Facture FAC-2026-001');
INSERT INTO acc_lignes (ecriture_id, ordre, compte, tiers, debit, credit) VALUES ('55555555-5555-5555-5555-555555555555',0,'411','SARL Nour',119000,0),('55555555-5555-5555-5555-555555555555',1,'701','',0,100000),('55555555-5555-5555-5555-555555555555',2,'4457','',0,19000);
\echo === 4. validation -> numero 1
UPDATE acc_ecritures e SET statut='validee', numero=(SELECT COALESCE(MAX(x.numero),0)+1 FROM acc_ecritures x WHERE x.journal_id=e.journal_id AND x.exercice_id=e.exercice_id), valide_le=now() WHERE e.id='55555555-5555-5555-5555-555555555555' RETURNING numero;
\echo === 5. ecriture 2 + validation -> numero 2
INSERT INTO acc_ecritures (id, dossier_id, exercice_id, journal_id, date_ecriture, libelle) VALUES ('66666666-6666-6666-6666-666666666666','22222222-2222-2222-2222-222222222222','33333333-3333-3333-3333-333333333333','44444444-4444-4444-4444-444444444444','2026-01-20','Facture FAC-2026-002');
INSERT INTO acc_lignes (ecriture_id, ordre, compte, tiers, debit, credit) VALUES ('66666666-6666-6666-6666-666666666666',0,'411','SARL Nour',59500,0),('66666666-6666-6666-6666-666666666666',1,'701','',0,50000),('66666666-6666-6666-6666-666666666666',2,'4457','',0,9500);
UPDATE acc_ecritures e SET statut='validee', numero=(SELECT COALESCE(MAX(x.numero),0)+1 FROM acc_ecritures x WHERE x.journal_id=e.journal_id AND x.exercice_id=e.exercice_id), valide_le=now() WHERE e.id='66666666-6666-6666-6666-666666666666' RETURNING numero;
\echo === 6. doublon de numero (doit echouer)
INSERT INTO acc_ecritures (id, dossier_id, exercice_id, journal_id, date_ecriture, libelle, statut, numero) VALUES ('77777777-7777-7777-7777-777777777777','22222222-2222-2222-2222-222222222222','33333333-3333-3333-3333-333333333333','44444444-4444-4444-4444-444444444444','2026-01-25','Doublon',  'validee', 1);
\echo === 7. periode verrouillee (doit echouer)
INSERT INTO acc_periodes (exercice_id, mois, statut) VALUES ('33333333-3333-3333-3333-333333333333','2026-01','ferme');
INSERT INTO acc_ecritures (id, dossier_id, exercice_id, journal_id, date_ecriture, libelle) VALUES ('88888888-8888-8888-8888-888888888888','22222222-2222-2222-2222-222222222222','33333333-3333-3333-3333-333333333333','44444444-4444-4444-4444-444444444444','2026-01-31','Dans un mois ferme');
\echo === 8. modification dune ecriture validee (doit echouer)
UPDATE acc_ecritures SET libelle='modifie' WHERE id='55555555-5555-5555-5555-555555555555';
\echo === 9. suppression dune ecriture validee (doit echouer)
DELETE FROM acc_ecritures WHERE id='55555555-5555-5555-5555-555555555555';
\echo === 10. ligne ajoutee a une ecriture validee (doit echouer)
INSERT INTO acc_lignes (ecriture_id, ordre, compte, debit, credit) VALUES ('55555555-5555-5555-5555-555555555555',9,'701',0,1);
\echo === 11. etat final
SELECT j.code, e.numero, e.statut, e.date_ecriture FROM acc_ecritures e JOIN acc_journaux j ON j.id=e.journal_id ORDER BY e.numero;
SELECT count(*) AS lignes FROM acc_lignes;
