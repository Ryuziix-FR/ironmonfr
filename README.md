# IronmonFR — site du défi IronMon

Site vitrine de la communauté **IronmonFR Officiel** : présentation du défi IronMon et de ses trois niveaux de difficulté (Standard, Ultimate, Kaizo), panthéon des vainqueurs par mode et par version, et formulaire de soumission avec validation par un modérateur.

- **Site** : pages HTML/CSS/JS statiques (aucun serveur à maintenir).
- **Données** : Supabase (base Postgres + authentification de l’admin).
- **Hébergement prévu** : GitHub Pages, avec le domaine `ironmonfr.com` (vérifié libre le 01/12/2026).

---

## 1. Structure du projet

```
Site IronmonFR/
├── index.html              Accueil : présentation du défi, règles des 3 modes, versions
├── pantheon.html           Panthéon filtrable par mode et par version
├── soumettre.html          Formulaire de soumission d’une victoire
├── admin.html              Espace modération (connexion + validation)
├── MISE-EN-LIGNE.md        Checklist de mise en ligne + passation à une autre session
├── assets/
│   ├── config.js           ⚠️ LE SEUL FICHIER À REMPLIR (Supabase + Discord)
│   ├── site.js             Toute la logique (rendu, formulaire, modération)
│   ├── styles.css          Design clair et moderne
│   ├── pokemon-fr.js       Noms FR/EN des 1025 Pokémon (généré, ne pas éditer)
│   └── favicon.svg
├── supabase/schema.sql     Schéma + règles de sécurité à exécuter dans Supabase
├── gen_pokemon_names.py    Régénère pokemon-fr.js si besoin
└── tools/                  Données source PokeAPI (pour la régénération)
```

---

## 2. Prévisualiser le site tout de suite

1. Double-clique sur `index.html` : le site s’ouvre dans le navigateur.
2. Pour voir le **design du panthéon** sans base de données : ouvre `pantheon.html?demo`.
   (Les fiches affichées sont fictives et le bandeau de démonstration le précise.)
3. Tant que Supabase n’est pas configuré, le formulaire est désactivé et le panthéon affiche « bientôt en ligne ». C’est normal.

> Pour tester le formulaire et la connexion admin en local, utilise un petit serveur :
> ouvre un terminal dans le dossier et lance `python -m http.server 8000`, puis va sur `http://localhost:8000`.

---

## 3. Créer la base Supabase (gratuit, ~10 minutes)

1. Va sur <https://supabase.com>, crée un compte et un **New project**.
   - Nom : `ironmonfr` — région : Europe (Paris ou Francfort).
   - Note le mot de passe de la base (il ne sert pas au site).
2. Dans **SQL Editor → New query**, colle tout le contenu de `supabase/schema.sql`, puis **Run**.
3. **Authentication → Providers → Email** : désactive **« Enable email signups »** (les visiteurs ne doivent pas pouvoir créer de compte).
4. **Authentication → Users → Add user** : crée le compte de modération (ton e-mail + un mot de passe solide), avec **« Auto Confirm User »** coché.
5. **Project Settings → API** : copie **Project URL** et la clé **`anon public`**.
6. Ouvre `assets/config.js` et remplace :

```js
supabaseUrl: "https://VOTRE-PROJET.supabase.co",
supabaseAnonKey: "VOTRE_CLE_ANON_PUBLIQUE",
```

⚠️ La clé `anon public` est faite pour être publique : les règles RLS empêchent toute lecture des fiches non validées et toute modification. **Ne mets jamais la clé `service_role` dans le site.**

### Colonne `mode` (Standard, Ultimate, Kaizo)

Chaque fiche enregistre le mode du run dans la colonne `mode` : `standard`, `ultimate` ou `kaizo` (`kaizo` par défaut).

- **Base neuve** : rien à faire, `schema.sql` crée déjà la colonne.
- **Base créée avant l’ajout du mode** : dans **SQL Editor**, exécute la commande `alter table public.victories add column if not exists mode …` de `schema.sql` (ou tout le fichier, qui peut être rejoué). Les fiches déjà enregistrées passent en Kaizo.
- ⚠️ Fais-le **avant** de mettre en ligne la version du site qui envoie le mode : sans la colonne, le formulaire de soumission échoue.

### Tester

- Ouvre `http://localhost:8000/soumettre.html`, remplis une fiche : elle doit apparaître dans `admin.html` (onglet « En attente »).
- Connecte-toi à `admin.html` avec le compte créé à l’étape 4, clique **Publier**.
- La fiche doit apparaître dans `pantheon.html` après rechargement.
- Vérifie qu’une fiche « en attente » n’est **pas** visible en navigation privée (test des règles RLS).

---

## 4. Lien Discord

Toujours dans `assets/config.js`, remplace :

```js
discordInvite: "https://discord.gg/VOTRE-LIEN",
```

par le vrai lien d’invitation (Discord → ton serveur → Inviter → lien permanent). Tous les boutons « Discord » du site l’utilisent automatiquement.

---

## 5. Mettre le site en ligne (GitHub Pages, gratuit)

1. Installe/ouvre **GitHub Desktop** (déjà présent sur le PC) et connecte ton compte GitHub.
2. **File → Add local repository** → choisis le dossier `Site IronmonFR`.
3. Crée le dépôt puis **Publish repository** :
   - décoche **Keep this code private** (GitHub Pages gratuit exige un dépôt public) ;
   - le code du site ne contient aucun secret : la clé Supabase publique est protégée par les règles RLS.
4. Sur github.com, ouvre le dépôt → **Settings → Pages** :
   - Source : **Deploy from a branch** ;
   - Branch : **main** / **(root)** → Save.
5. Après une à deux minutes, le site est visible sur `https://<ton-pseudo>.github.io/<nom-du-depot>/`.

Chaque modification future = commit + push dans GitHub Desktop, et le site se met à jour tout seul.

---

## 6. Brancher le domaine `ironmonfr.com`

1. Achète le domaine chez un registrar : **OVH** (français), **Porkbun**, **Namecheap** ou **Cloudflare**. Compte 10–20 €/an. `ironmonfr.com` était libre au 01/12/2026.
2. Sur GitHub : dépôt → **Settings → Pages → Custom domain** → saisis `ironmonfr.com` → Save.
3. Chez le registrar, dans la zone DNS :
   - 4 enregistrements **A** pour `@` :
     `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - 1 enregistrement **CNAME** pour `www` → `<ton-pseudo>.github.io`
4. Attends la propagation DNS (de quelques minutes à quelques heures), puis coche **Enforce HTTPS** dans GitHub Pages.

> Si tu préfères Vercel ou Netlify, le dossier s’y déploie tel quel ; seul le réglage DNS du domaine change.

---

## 7. Modération

- Page : `admin.html` (lien discret en pied de page).
- Connexion : le compte créé dans Supabase (étape 3.4).
- Onglets : **En attente**, **Publiées**, **Refusées**, **Toutes**.
- Actions : **Publier**, **Refuser**, **Dépublier**, **Supprimer**.
- Une fiche refusée reste en base (utile en cas de litige) ; « Supprimer » l’efface définitivement.

### Bon à savoir

- Un projet Supabase **gratuit se met en pause après une semaine sans activité**. Pour un petit site, surveille-le avec un service gratuit type **UptimeRobot** (ping toutes les 5 minutes) : cela évite la pause et te prévient si le site tombe.
- La validation manuelle protège du spam. Si le formulaire est un jour inondé, on pourra ajouter un captcha (Cloudflare Turnstile) sans changer le reste.

---

## 8. Modifier le contenu

- **Textes, règles, versions** : directement dans `index.html` (et les autres pages).
- **Liste des Pokémon** : `assets/pokemon-fr.js` est généré automatiquement depuis PokeAPI (noms français et anglais, 1025 espèces). Pour le régénérer après une mise à jour de PokeAPI :
  ```
  python -I gen_pokemon_names.py tools/pokemon_species_names.csv assets/pokemon-fr.js
  ```
- Les sprites sont chargés depuis PokeAPI (`raw.githubusercontent.com`) à partir du nom saisi. Les formes spéciales (Méga-Évolutions, formes régionales) affichent le sprite de base.
- **Contenu à relire par l’équipe** : le texte des règles (section « Règlement » de l’accueil, un onglet par mode) résume les règles officielles Standard, Ultimate et Kaizo, telles que présentées sur [Poképédia](https://www.pokepedia.fr/IronMon_Challenge). Vérifiez-le et ajustez-le si votre règlement officiel diffère.

---

## 9. Checklist de mise en ligne

- [ ] Projet Supabase créé, `schema.sql` exécuté sans erreur
- [ ] Inscriptions e-mail désactivées
- [ ] Compte admin créé (auto-confirmé)
- [ ] `assets/config.js` rempli (URL + clé anon + lien Discord)
- [ ] Test soumission → validation → affichage dans le panthéon
- [ ] Test en navigation privée : les fiches en attente sont invisibles
- [ ] Dépôt GitHub publié (public) et GitHub Pages activé
- [ ] Domaine acheté, DNS configuré, HTTPS activé
- [ ] Lien Discord définitif en place
- [ ] Surveillance UptimeRobot installée (recommandé)
