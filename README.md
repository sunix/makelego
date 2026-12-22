# MakeLego

**Live app: https://sunix.github.io/makelego/**

MakeLego is a PWA for LEGO building instructions. Each set has interactive 3D instructions, step by step, and the full parts list.

- **3D instructions**: every step rebuilt as a 3D model that you can rotate, with the new pieces highlighted.
- **Parts list**: grouped by color, type or step, with counters to sort your bricks, CSV export, and BrickLink references.
- **Buy the parts**: export the missing parts as a BrickStore `.bsx` file to import into a BrickLink Wanted List.
- **Your own instructions**: import a PDF or images; they are stored locally in your browser.
- **Offline and installable**, in English or French (EN/FR button).

The first set is the [Red Hat Fedora](https://sunix.github.io/makelego/#/set/redhat-fedora): 116 steps, 249 pieces.

## Run locally

```bash
./start.sh    # http://127.0.0.1:8765/, live reload, Ctrl-C to stop
```

There is no build step: the app is the static `site/` folder. Every push to `main` publishes it to GitHub Pages through `.github/workflows/pages.yml`.

## Contributing

- [AGENTS.md](AGENTS.md): project layout, conventions and checks (for people and coding agents).
- [tools/MODELING.md](tools/MODELING.md) (in French): the 3D model format and the tools to check it.
