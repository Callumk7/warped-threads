import type { JSONContent } from "@tiptap/core";

const text = (value: string): JSONContent => ({ type: "text", text: value });
const paragraph = (...content: JSONContent[]): JSONContent => ({ type: "paragraph", content });
const item = (...content: JSONContent[]): JSONContent => ({ type: "listItem", content });
const cells = (type: string, ...values: string[]): JSONContent => ({
  type: "tableRow",
  content: values.map((value) => ({ type, content: [paragraph(text(value))] })),
});

// Has no block IDs on purpose: UniqueID assigns them when the editor opens.
export const samplePage: JSONContent = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 2 }, content: [text("Sign-in flow")] },
    paragraph(
      text("Tracked in "),
      {
        type: "mention",
        attrs: { refType: "task", id: "auth-fix", label: "Investigate sign-in failure" },
      },
      text("."),
    ),
    paragraph(text("Sessions expire after thirty minutes of inactivity.")),
    {
      type: "bulletList",
      content: [
        item(paragraph(text("Validate the session")), {
          type: "bulletList",
          content: [
            item(paragraph(text("Check the expiry"))),
            item(paragraph(text("Check the signature"))),
          ],
        }),
        item(paragraph(text("Redirect to the original page"))),
      ],
    },
    {
      type: "table",
      content: [
        cells("tableHeader", "Case", "Result"),
        cells("tableCell", "Expired session", "Sign in again"),
      ],
    },
    paragraph(text("Open questions go here.")),
  ],
};
