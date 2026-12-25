# Documentation

**English** · [繁體中文](README.zh-TW.md)

Run these commands from the repository root. The Python 3.10+ entry point creates the shared `.venv` if needed and installs the dependencies in `scripts/requirements-docs.txt`. Building or serving the site also requires Node.js 22.12+ and npm for the React example. GitHub Actions uses Node.js 24.

```shell
python scripts/build_docs.py preview
python scripts/build_docs.py build
```

Omit the action to open the menu. Preview watches the schema, translation catalog, components, styles, icons, preview UI and Zensical content. Press Ctrl+C to stop the server.

## Sources and output

Start with [Build your first component](content/tutorial/first-component.md). The listings, interactive preview and ZIP download share the [first-component project](../skills/cross-framework-ui-components/assets/examples/first-component/). Edit its YAML and regenerate the documentation to keep them in sync.

- [zensical.toml](zensical.toml) defines navigation, language options and theme settings.
- The components, styles and icons pages come from the [bundled assets](../skills/cross-framework-ui-components/assets/). Build and preview package the [component preview](../skills/cross-framework-ui-components/scripts/preview/) and validated examples in `content/gallery/`. Edit the source assets and regenerate the Markdown with `python scripts/generate_docs.py`.
- [content/](content/) contains the generated English and Traditional Chinese reference pages. Edit the [schema](../skills/cross-framework-ui-components/assets/component.schema.json), [translation catalog](../scripts/docs.zh-TW.json) or [generator](../scripts/generate_docs.py) to change those pages.
- [overrides/](overrides/) and [language.js](content/javascripts/language.js) keep the language selector on the current chapter and heading.
- Zensical writes to `docs/site/` inside its project directory. A successful static build moves the site to `build/docs/`. GitHub Pages uploads only that directory.

## React example

The English and Traditional Chinese home and component pages link to the [live React example](https://kakuun333.github.io/CrossFrameworkUiComponents/examples/react/). Both site commands run `examples/react/build.py` in release mode and copy its `dist/` output to `docs/content/examples/react/` before Zensical starts. Restart preview after editing React sources. For React hot reload, run `python examples/react/build.py run --non-interactive`.

The [Pages workflow](../.github/workflows/docs.yml) tests pull requests and publishes one artifact containing both the reference and the example from the default branch. The example uses relative asset URLs so the same build works at the local site root and under the repository path on GitHub Pages.

## Checks

With the documentation dependencies installed, run the following from the repository root.

```shell
python scripts/generate_docs.py --check
python -m unittest discover -s tests -p test_generate_docs.py -v
python scripts/generate_docs.py --build
```

The integration tests build both languages for a local URL and a GitHub Pages project URL. The final command uses the same strict build as the [deployment workflow](../.github/workflows/docs.yml).
