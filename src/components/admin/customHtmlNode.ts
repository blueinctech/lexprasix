import { Node } from "@tiptap/react";

// "Custom HTML" inside an article: the pasted code is kept as-is in a
// data-custom-html attribute (so it survives editing unchanged) and shown here
// as a code box. On the website it is cleaned with sanitizeCustomHtml and
// displayed as real HTML (see expandCustomHtml in lib/sanitize).

export const CustomHtml = Node.create({
  name: "customHtml",
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      html: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-custom-html") ?? "",
        renderHTML: (attrs) => ({ "data-custom-html": String(attrs.html ?? "") }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-custom-html]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", HTMLAttributes];
  },

  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement("div");
      dom.contentEditable = "false";
      dom.className = "lp-custom-html-editor";
      const label = document.createElement("div");
      label.className = "lp-custom-html-editor__label";
      label.textContent = "Custom HTML · click to select, then “Edit HTML” in the toolbar";
      const code = document.createElement("pre");
      const html = String(node.attrs.html ?? "");
      code.textContent = html.length > 600 ? `${html.slice(0, 600)}…` : html || "(empty)";
      dom.append(label, code);
      return { dom };
    };
  },
});
