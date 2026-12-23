# Audita AI | أوديتا AI

**Comptabilité générale et audit financier pour les PME algériennes — SCF (loi 07-11), dinar algérien, français et arabe (RTL).**

[![Application](https://img.shields.io/badge/application-audita--ai--comptable.vercel.app-0F766E?style=flat-square)](https://audita-ai-comptable.vercel.app/auth)
[![Next.js 15](https://img.shields.io/badge/Next.js-15_App_Router-0F172A?style=flat-square)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square)](https://www.typescriptlang.org/)
[![Tests](https://img.shields.io/badge/tests-20_passing-16A34A?style=flat-square)](#tests)

Audita n'est pas un tableau de bord posé sur des factures : c'est une comptabilité.
Une écriture est une écriture — date, journal, lignes au débit et au crédit, pièce
justificative — et tout ce que l'écran affiche (grand livre, balance, TVA, tableau
de bord) est calculé à partir d'elles. Aucun chiffre n'est saisi deux fois, et
aucun chiffre n'est inventé quand une donnée manque.

---

## 1. Comptes et espaces

L'inscription est libre. Depuis `/auth`, l'onglet **Créer un compte** demande un
nom, un e-mail et un mot de passe de 8 caractères minimum, crée le compte et
ouvre la session. Il n'y a pas de compte partagé, pas d'identifiant par défaut,
et le script `npm run seed:admin` n'est qu'une amorce pour une base neuve : ce
n'est pas la porte d'entrée de l'application.

Un compte neuf arrive **sans dossier**. `/comptabilite` ouvre alors directement
la création du premier dossier, puis de son exercice. Tout ce qui est créé
ensuite appartient à ce compte : dossiers, exercices, journaux, écritures,
pièces, périodes, historique, exports.

L'isolation n'est pas seulement visuelle. Chaque lecture et chaque écriture
vérifie en SQL que le dossier appartient à la session qui appelle. Un identifiant
de dossier obtenu ailleurs ne donne rien : l'API répond `404 INTROUVABLE` avant
de lire la moindre ligne, et un exercice appartenant à un autre dossier est
refusé de la même façon. C'est vérifié avec deux comptes réels, deux dossiers, en
appelant l'API avec la session de l'autre compte — lectures, écritures,
verrouillage de période, validation, export.

Dans son espace, un compte a tous les droits : créer un dossier, un exercice, une
écriture, joindre une pièce, verrouiller un mois, consulter l'historique, lancer
les états, exporter. Il n'y a pas encore de rôles, et aucun rôle ne bloque une
opération aujourd'hui.

Le **plan comptable SCF** (331 comptes) n'appartient à personne : c'est une donnée
nationale, stockée une seule fois et partagée par tous les comptes.

---

## 2. La comptabilité — `/comptabilite`

| Élément | Ce qui est réellement implémenté |
| :--- | :--- |
| **Dossier** | Raison sociale, NIF, adresse, devise (DZD), régime de TVA. |
| **Exercice** | Dates de début et de fin ; toute écriture hors de ces bornes est refusée. |
| **Plan comptable SCF** | 331 comptes de la nomenclature officielle (arrêté du 26 juillet 2008), classes 1 à 7, libellés français et arabes, injectés au premier démarrage. La classe 8 (hors bilan) est déclarée ; l'arrêté ne fixe aucun compte numéroté pour elle, elle est donc laissée vide plutôt que remplie de numéros inventés. |
| **Journaux** | `AC` (achats), `VE` (ventes), `BQ` (banque), `CA` (caisse), `OD` (opérations diverses), créés avec le dossier. |
| **Numérotation** | Continue, sans trou et sans doublon, **par journal et par exercice**. Le numéro est attribué à la validation, jamais à la saisie, dans la même instruction SQL que la mise à jour, et il n'est plus modifiable ensuite. Un index unique partiel en base rend un doublon impossible. |
| **Saisie d'écriture** | Date, journal, libellé, référence, lignes `compte / tiers / débit / crédit`. Le total débit et le total crédit s'affichent en direct avec l'état « Équilibrée / Déséquilibrée ». |
| **Pièce justificative** | Le fichier est **stocké en base** (nom, type MIME, taille, empreinte SHA-256, contenu), pas seulement référencé par un lien. Une écriture sans pièce ne peut pas être validée. Taille maximale 2,5 Mo par pièce. |
| **Verrouillage des périodes** | Un mois fermé refuse toute création, modification ou suppression d'écriture, et une écriture ne peut pas en sortir : le trigger PostgreSQL contrôle le mois d'origine (`OLD`) autant que le mois d'arrivée (`NEW`), sur `INSERT`, `UPDATE` et `DELETE`. Le refus est appliqué côté application **et** en base : un appel direct à l'API ne passe pas non plus. C'est la règle du décret exécutif 09-110, article 13. |
| **Écriture validée** | Figée. Ni modification, ni suppression, ni ajout de ligne — garanti par des triggers, pas seulement par l'interface. C'est l'intangibilité des écritures du décret exécutif 09-110, article 6. |

### Les états, tous calculés depuis les écritures

- **Grand livre** — mouvements par compte, solde progressif après chaque ligne.
- **Balance** — un solde par compte, totaux débit et crédit, contrôle d'équilibre affiché.
- **Balance auxiliaire** — ventilation par tiers des comptes collectifs (40x, 41x, 42x, 43x, 45x, 46x) et contrôle **« somme des soldes par tiers = solde du compte collectif »** ; un écart signale une ligne sans tiers au lieu de le masquer.
- **Feuille de TVA** — TVA collectée (4457), TVA déductible (4456) dont immobilisations (44562), net à payer ou crédit de TVA, et les chiffres de la **G50** : chiffre d'affaires taxable, TVA collectée, TVA déductible, TVA nette.
- **Exports** — CSV des écritures (journal, date, numéro, statut, compte, tiers, libellé, débit, crédit) et sauvegarde JSON complète du dossier (exercices, journaux, périodes, écritures, lignes, pièces).

---

## 3. L'historique — `/comptabilite` → Historique

Chaque opération qui compte laisse une trace : dossier et exercice créés,
écriture créée, modifiée, validée ou supprimée, pièce jointe, période verrouillée
ou rouverte, export CSV, sauvegarde. La ligne porte la date et l'heure, l'auteur,
le type d'opération et un détail lisible (libellé, journal, numéro, mois).

L'écran se filtre par période (du / au) et par type d'opération, et se lit du
plus récent au plus ancien. **Aucune ligne d'historique ne peut être modifiée ni
supprimée** : il n'existe ni bouton ni route pour cela, et la table `acc_audit`
est protégée en base par des triggers qui refusent `UPDATE`, `DELETE` et
`TRUNCATE` — un accès direct à PostgreSQL ne réécrit pas le journal non plus.

Chaque opération comptable écrit sa ligne d'audit dans la **même instruction
SQL** que la modification qu'elle décrit : si le journal échoue, l'écriture n'est
pas enregistrée. C'est le journal électronique exigé d'un logiciel de
comptabilité par le décret exécutif 09-110, article 18 : chaque opération y est
enregistrée avec son auteur, la date, l'heure et son détail.

---

## 4. L'IA reste une assistante — `/scanner`

L'OCR lit une facture et **propose** une écriture : journal, comptes, montants,
équilibre. La proposition affiche toujours les comptes et les montants qu'elle a
choisis, et **rien n'est enregistré avant la validation humaine**. Aucune facture
de démonstration n'est inventée quand un document est illisible : la route répond
par une erreur explicite.

---

## 5. Diagnostic financier — `/diagnostic`

Bilan saisi (actif / passif), ratios déterministes (FRNG, BFR, trésorerie nette,
liquidité, autonomie financière, endettement, ROE) et rapport de synthèse. Le
tableau de bord n'affiche le score de santé que si le diagnostic porte sur le
dossier comptable courant ; sinon la carte le dit au lieu d'afficher un chiffre
emprunté à un autre dossier.

---

## 6. Captures

Toutes prises sur l'application déployée, avec un dossier réel (SARL Nour,
exercice 2026).

| Saisie d'écriture | Grand livre |
| :---: | :---: |
| ![Saisie](docs/screens/saisie.png) | ![Grand livre](docs/screens/grand-livre.png) |

| Balance | Balance auxiliaire |
| :---: | :---: |
| ![Balance](docs/screens/balance.png) | ![Auxiliaire](docs/screens/auxiliaire.png) |

| TVA et G50 | Période verrouillée |
| :---: | :---: |
| ![TVA](docs/screens/tva.png) | ![Période verrouillée](docs/screens/periode-verrouillee.png) |

| Tableau de bord (grand livre) | Interface arabe (RTL) |
| :---: | :---: |
| ![Tableau de bord](docs/screens/dashboard.png) | ![Arabe](docs/screens/arabe.png) |

---

## 7. Schéma et règles en base

Le schéma se migre tout seul : au premier appel authentifié, l'application crée
ses tables avec un DDL idempotent (`CREATE TABLE IF NOT EXISTS`, index
conditionnels, fonctions et triggers recréés), enregistre la version dans
`acc_migrations`, et injecte le plan comptable. Rien n'est supprimé, rien n'est
vidé, et un déploiement qui a déjà la bonne version ne rejoue rien.

```
acc_plan_comptable  plan SCF (code, libellés FR/AR, classe, nature) — partagé
acc_dossiers        dossier comptable, rattaché à un utilisateur
acc_exercices       exercice daté d'un dossier
acc_journaux        AC, VE, BQ, CA, OD — uniques par dossier
acc_periodes        verrouillage mensuel (mois 'YYYY-MM', statut ferme)
acc_ecritures       écriture (journal, date, libellé, statut, numéro)
acc_lignes          lignes (compte, tiers, débit, crédit)
acc_pieces          pièces justificatives stockées (base64 + sha256)
acc_audit           journal des opérations (historique)
acc_migrations      version du schéma appliquée
```

Les règles qui comptent sont dans la base, pas seulement dans l'interface :

- `acc_ecritures_numero` — index unique partiel `(journal_id, exercice_id, numero)` : un numéro ne peut pas être attribué deux fois.
- `acc_ecritures_periode` — trigger `BEFORE INSERT/UPDATE/DELETE` : refuse une écriture dont le mois d'arrivée (`NEW`) **ou** le mois d'origine (`OLD`) est verrouillé (`PERIODE_FERMEE`). Une écriture ne peut donc ni entrer dans un mois fermé, ni y être modifiée ou supprimée, ni en sortir.
- `acc_audit_immuable` — trigger `BEFORE UPDATE/DELETE` par ligne et `BEFORE TRUNCATE` par table : le journal d'audit ne se réécrit pas (`JOURNAL_AUDIT_IMMUABLE`).
- `acc_ecritures_figee` — trigger `BEFORE UPDATE/DELETE` : une écriture validée ne bouge plus (`ECRITURE_VALIDEE_IMMUABLE`).
- `acc_lignes_figees` — trigger `BEFORE INSERT/UPDATE/DELETE` : les lignes d'une écriture validée sont figées.

Le fichier [`db/accounting-check.sql`](db/accounting-check.sql) rejoue ces règles
sur une base PostgreSQL : il valide deux écritures, puis tente un numéro en
double, une écriture dans un mois fermé, une modification, une suppression et
l'ajout d'une ligne. Chaque refus attendu apparaît en `ERROR` — c'est le résultat
correct.

---

## 8. Tests

```bash
npm test
```

20 tests, tous verts. Ceux qui portent la comptabilité :

| Test | Ce qu'il prouve |
| :--- | :--- |
| 1 | Une écriture déséquilibrée est refusée ; une écriture équilibrée passe. |
| 2 | Un compte absent du plan comptable SCF est refusé. |
| 3 | La numérotation est continue, sans doublon et sans trou. |
| 4 | Une période verrouillée refuse toute écriture. |
| 5 | La balance égale la somme du grand livre. |
| 6 | La TVA de la période se raccorde aux écritures. |
| 7 | La balance auxiliaire se raccorde au compte collectif. |
| 8 | Le plan comptable SCF est complet et sans doublon. |
| 9 | Le schéma est idempotent et ne détruit rien. |
| 10 | L'export CSV reprend chaque ligne d'écriture. |
| 11 | Le verrou de période couvre le mois d'origine et la suppression, pas seulement l'insertion. |
| 12 | Le journal d'audit est protégé en base : `UPDATE`, `DELETE` et `TRUNCATE` sont refusés par des triggers. |

Les huit autres couvrent le script d'amorçage administrateur : il refuse de
tourner sans `DATABASE_URL`, sans `ADMIN_EMAIL`, sans `ADMIN_PASSWORD` (aucun mot
de passe par défaut), rejette un mot de passe de moins de 12 caractères, rejette
l'ancien mot de passe publié, et refuse un mot de passe de plus de 72 octets que
bcrypt tronquerait.

---

## 9. Développement local

```bash
git clone https://github.com/Ouissal-Hadji/Audita-AI.git
cd Audita-AI
npm install
cp .env.example .env.local
```

Renseigner `.env.local` :

```env
DATABASE_URL="postgresql://user:password@ep-…neon.tech/neondb?sslmode=require"
AUTH_SECRET="<32 octets hexadécimaux>"
GEMINI_API_KEY="<clé Google AI Studio, optionnelle>"
```

Générer le secret de session :

```bash
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

Puis :

```bash
npm run dev     # http://localhost:3000
npm run build   # build de production (type-check + lint)
npm test        # 18 tests
```

Le schéma comptable n'a pas de migration à lancer : il s'applique au premier
appel authentifié. `db/schema.sql` documente les tables applicatives (utilisateurs,
factures, diagnostics) et `db/accounting-check.sql` sert de preuve rejouable des
règles comptables.

### Déploiement

Vercel, branche `main`. Variables d'environnement : `DATABASE_URL`,
`AUTH_SECRET`, `GEMINI_API_KEY` (optionnelle), `ALLOW_REGISTRATION`
(`true` par défaut ; `false` referme l'inscription).

---

## 10. Limites connues

- **Classe 8** : déclarée dans le plan, sans comptes numérotés — l'arrêté ne les fixe pas.
- **Pas de rôles** : chaque compte est propriétaire de son espace, sans profil lecteur ou comptable.
- **Un dossier par défaut** : l'application en accepte plusieurs, mais l'écran travaille sur le premier.
- **Pièces** : 2,5 Mo maximum par fichier, stockées en base.
- **Scanner** : l'OCR et sa proposition d'écriture ne sont pas encore reliés à la saisie comptable ; la proposition se recopie à la main.
- **Historique** : les 300 dernières opérations d'un dossier sont affichées par défaut, filtrables par période et par type.
- **Journal d'audit définitif** : une ligne d'audit ne peut plus être modifiée ni supprimée, même par un administrateur, sans désactiver explicitement le trigger en base. C'est voulu (article 18), et cela vaut aussi pour les lignes laissées par un compte supprimé.

---

## 11. Structure

```text
src/
├── app/
│   ├── page.tsx                  Tableau de bord (chiffres du grand livre)
│   ├── auth/page.tsx             Connexion et création de compte
│   ├── comptabilite/page.tsx     Saisie, grand livre, balance, auxiliaire, TVA, périodes, historique, export
│   ├── scanner/page.tsx          OCR de facture et proposition d'écriture
│   ├── diagnostic/page.tsx       Bilan, ratios, rapport
│   └── api/
│       ├── auth/                 register, login, logout, me, change-password
│       └── acc/[action]/         state, dossier, exercice, période, écriture, pièce, états, historique, export
├── lib/
│   ├── acc/schema.mjs            DDL idempotent, index et triggers
│   ├── acc/scf.mjs               Plan comptable SCF (331 comptes, FR/AR)
│   ├── acc/core.mjs              Règles pures : validation, numérotation, états, CSV
│   ├── acc/store.ts              Accès Neon, isolation par dossier, audit
│   ├── acc/i18n.ts               Libellés FR / AR
│   ├── auth.ts, session.ts       bcrypt, cookie de session signé (jose)
│   └── ratios.ts                 Ratios financiers déterministes
├── db/
│   ├── schema.sql                Tables applicatives
│   └── accounting-check.sql      Preuve rejouable des règles comptables
└── docs/screens/                 Captures de l'application
```
