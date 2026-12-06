/**
Syntax colours for fenced code, one source for `astro.config.mjs` and its
test. Each is at least 5:1 on the code block background (`--paper-deep`
#e9e3d7), against the 4.5:1 AA needs; the ratios are in `tokens.css`.
Shiki's own `min-light` fell to 1.38 (comments) and 3.62 (strings) there.
*/
export const CODE_COLOURS = {
  text: "#26231f",
  comment: "#5f584b",
  keyword: "#a3201a",
  string: "#1e6b2e",
  constant: "#1d4f91",
  function: "#6a3aa8",
  parameter: "#8a4b00",
} as const;

const rule = (scope: string[], foreground: string) => ({
  scope,
  settings: { foreground },
});

/** A small light theme with the scopes `min-light` coloured, darkened. */
export const codeTheme = {
  name: "petrichor-code",
  type: "light" as const,
  fg: CODE_COLOURS.text,
  tokenColors: [
    rule(
      [
        "keyword.operator.accessor",
        "meta.group.braces.round.function.arguments",
        "meta.template.expression",
        "punctuation.definition.arguments",
        "punctuation.definition.dict",
        "punctuation.separator",
        "meta.function-call.arguments",
      ],
      CODE_COLOURS.text
    ),
    rule(["comment", "string.quoted.docstring.multi"], CODE_COLOURS.comment),
    rule(
      [
        "keyword",
        "storage.modifier",
        "storage.type",
        "support.type.property-name.json",
        "entity.name.tag.yaml",
        "punctuation.separator.key-value",
        "punctuation.definition.template-expression",
      ],
      CODE_COLOURS.keyword
    ),
    rule(
      [
        "string",
        "markup.fenced_code",
        "markup.inline",
        "entity.name.tag",
        "markup.underline.link",
        "keyword.other.template",
      ],
      CODE_COLOURS.string
    ),
    rule(
      [
        "constant.numeric",
        "constant.language",
        "constant.other.placeholder",
        "variable.language.this",
        "variable.other.object",
        "variable.other.class",
        "variable.other.constant",
        "meta.property-name",
        "meta.property-value",
        "support",
        "meta.link.inline.markdown",
      ],
      CODE_COLOURS.constant
    ),
    rule(
      [
        "support.function",
        "entity.name.type",
        "entity.other.inherited-class",
        "meta.function-call",
        "meta.instance.constructor",
        "entity.other.attribute-name",
        "entity.name.function",
        "strong",
        "markup.heading.markdown",
        "markup.bold.markdown",
      ],
      CODE_COLOURS.function
    ),
    rule(["variable.parameter.function"], CODE_COLOURS.parameter),
  ],
};
