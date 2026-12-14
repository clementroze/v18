const paragraphs = [
  "Born in New York, raised in London, and shaped by French and Singaporean roots, I've always lived at the crossroads. That lens of contrast and connection deeply informs how I design: layered and grounded in multiple perspectives.",
  "I believe great design should be both accessible and beautiful. Whether I'm fine-tuning a Figma component, refining an interaction, or diving into ARIA specs, I care about the little things that make interfaces feel just right.",
  "When I'm not up at 3 a.m. nudging pixels into place, I'm usually on a side quest – a new sport every semester, taking part in a random research study, or hours deep into some obscure internet lore."
];

function words(text, prefix) {
  return text.split(/(\s+)/).map((part, index) =>
    index % 2 || !part ? part : <span key={prefix + '-' + index}>{part}</span>
  );
}

// Splits copy into word spans; [label](url) becomes a link around its words.
export function RevealWords({ copy }) {
  return copy.split(/(\[[^\]]+\]\([^)]+\))/).map((chunk, index) => {
    const link = chunk.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    return link
      ? <a key={index} href={link[2]}>{words(link[1], index)}</a>
      : words(chunk, index);
  });
}

export default function Bio() {
  return <section id="bio">
    <h1 className="sr-only">About Clément Rozé</h1>
    {paragraphs.map(copy => <p className="bio-paragraph" key={copy}>
      <RevealWords copy={copy} />
    </p>)}
  </section>;
}
