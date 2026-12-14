# OlivElephant

Statički redizajn sajta. HTML, CSS, JavaScript i mediji nalaze se u folderu `site/`; nije potreban build.

## Lokalni pregled

Iz korijena projekta pokreni:

```sh
python -m http.server 8080 --directory site
```

Otvori http://localhost:8080.

## GitHub Pages

1. Postavi projekt u GitHub repozitorij na granu `main`, uz očuvanu strukturu foldera.
2. U repozitoriju otvori **Settings → Pages → Build and deployment → Source** i izaberi **GitHub Actions**.
3. U **Actions → Deploy to GitHub Pages** pokreni **Run workflow** ili pošalji novu izmjenu u `site/` na granu `main`.
4. Nakon uspješne objave, adresu sajta pronađi u **Settings → Pages** ili u rezultatu workflowa.

Workflow objavljuje samo sadržaj foldera `site/`. Relativne putanje omogućavaju pregled i na adresi oblika `https://USERNAME.github.io/REPOSITORY/`.

Referenca: [GitHub dokumentacija za Pages workflow](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).
