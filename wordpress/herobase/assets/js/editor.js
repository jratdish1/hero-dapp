/** Block editor side of the HERO blocks. Plain WordPress scripts, so there's nothing to compile. */
((blocks, element, editor, components, render) => {
  const el = element.createElement;
  const { InnerBlocks, InspectorControls, useBlockProps, useInnerBlocksProps } = editor;
  const { PanelBody, TextControl, TextareaControl, SelectControl, Disabled } = components;

  const icons = ["award", "book-open", "bot", "circle-play", "compass", "flame", "gift", "infinity", "landmark", "map", "megaphone", "network", "newspaper", "radio", "scroll-text", "shield-check", "tent", "users", "vote"];
  const field = {
    ribbon: ["Ribbon stripes", TextControl, { help: "A color letter and a width, outside to middle. g gold, t teal, s silver, z bronze, k black, r red, b blue. Example: g3 k1 t1" }],
    icon: ["Medal picture", SelectControl, { options: icons.map((value) => ({ value, label: value.replace(/-/g, " ") })) }],
    heading: ["Heading", TextControl, {}],
    text: ["Text", TextareaControl, {}],
    path: ["App address", TextControl, { help: "Starts with /, such as /swap. If that tool is paused, the button says so." }],
    label: ["Label", TextControl, {}],
  };
  const settings = (props) => {
    const keys = Object.keys(field).filter((k) => k in props.attributes);
    return (
      keys.length > 0 &&
      el(
        InspectorControls,
        null,
        el(
          PanelBody,
          { title: "Settings" },
          keys.map((k) =>
            el(field[k][1], { key: k, label: field[k][0], value: props.attributes[k], onChange: (v) => props.setAttributes({ [k]: v }), __nextHasNoMarginBottom: true, __next40pxDefaultSize: true, ...field[k][2] }),
          ),
        ),
      )
    );
  };

  /* These blocks hold ordinary blocks inside, so the text is edited in place. */
  const holders = {
    "hero/page-head": { cls: "hb page-head", template: [["core/heading", { level: 1, placeholder: "Page title" }], ["core/paragraph", { className: "is-style-hero-lead", placeholder: "One line on what this page is for" }]] },
    "hero/coin": { cls: "hb page-head", template: [["core/heading", { level: 1 }], ["core/paragraph", { className: "is-style-hero-lead" }], ["core/buttons"]] },
    "hero/filter": { cls: "hb filterable", template: [["core/heading", { level: 3 }], ["core/list", { className: "is-style-hero-rows" }]] },
  };

  for (const type of blocks.getBlockTypes().filter((t) => t.name.startsWith("hero/"))) blocks.unregisterBlockType(type.name);
  const defs = window.heroBlocks || {};
  for (const [name, def] of Object.entries(defs)) {
    const holder = holders[name];
    blocks.registerBlockType(name, {
      ...def,
      edit: (props) => {
        const shell = useBlockProps(holder ? { className: holder.cls } : {});
        if (!holder) return el("div", shell, settings(props), el(Disabled, null, el(render, { block: name, attributes: props.attributes })));
        const inner = useInnerBlocksProps({ className: name === "hero/filter" ? "" : "ph-text" }, { template: holder.template });
        return el("div", shell, settings(props), el("div", { className: "wrap" }, el("div", inner)));
      },
      save: () => (holder ? el(InnerBlocks.Content) : null),
    });
  }
})(window.wp.blocks, window.wp.element, window.wp.blockEditor, window.wp.components, window.wp.serverSideRender);
