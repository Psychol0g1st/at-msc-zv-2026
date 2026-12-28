# Authoring guide: lessons + cards (agents and humans)

One lesson file and one card file per exam topic: `data/lessons/<ID>.yaml`, `data/cards/<ID>.yaml` (ID = E1..E6, G1..G7).
Content language: Hungarian. Check with `python3 scripts/validate_content.py <ID>`; 0 errors required.
Model file for tone and depth: `data/lessons/_minta.yaml` (E4.4). Read it before writing.

## Reader
Tired MSc student, oral exam in two weeks. Read the official text once, did not fully get it.
The lesson must make them UNDERSTAND it, then be able to SAY it to a committee.

## Text rules
- Plain, precise, spoken-style Hungarian. Tegezés. Short sentences. Name who does what. First the everyday situation or question, then the technical term, then the formula.
- Introduce every technical term with a one-clause meaning at first use. English term in parentheses once.
- Concrete numbers, names, small cases. A worked example is calculated to the end, every step visible, and the numbers must be right (recompute with python).
- No filler ("fontos megjegyezni", "összességében elmondható", "a mai digitális világban"), no praise, no emoji, no rhetorical "nem X, hanem Y" padding, no exclamation marks, no invented slogans. Do not start sections with a definition copied from the source.
- An analogy only if it explains the mechanism; say where it breaks down.
- Source of truth = `sources/aldine_main.tex` section of the subtopic. Do not contradict it. Standard textbook knowledge may be added for explanation. Never invent case numbers, dates, statute paragraphs or statistics: legal/version facts only if in the source. If you find an error in the source, do not copy it: write the correct thing and report it.
- Text = Markdown subset: `**bold**`, `*italic*`, `` `code` ``, `- ` and `1. ` lists, `| tables |`, fenced code blocks, blank line between paragraphs. No headings, no raw HTML, no links.
- Math: `\( ... \)` inline, `\[ ... \]` display. Never `$`. KaTeX-compatible. In math use `\lt`, `\gt` instead of `<`, `>`. Hungarian decimal comma: `0{,}5`.
- YAML: every text value as block scalar (`|-`) so backslash, colon and quotes need no escaping. Short plain ids/ints inline.

## Lesson file
```yaml
topic: E4
big_picture: |-        # 80-150 words: what question does this topic answer, how the subtopics follow from each other
oral_outline:          # skeleton of a 10-minute answer, 5-8 steps, sum of minutes = 10
  - { min: 1, say: "..." }
subtopics:
  - id: E4.4
    question: |-       # the subtopic as ONE guiding question a curious person would ask
    minutes: 8         # honest study time, 4-15
    pretest:           # asked BEFORE reading; answerable by common sense guess; a = 1-3 sentences
      q: |-
      a: |-
    plain: |-          # plain-language explanation, 180-450 words (long/mathy subtopic up to 650). Covers EVERY main idea of the source section, in teaching order.
    example:           # one worked example or concrete case, 80-250 words
      title: |-
      body: |-
    terms:             # 3-8 key terms, meaning in max 20 words of plain Hungarian
      - { term: "...", meaning: "..." }
    say_it:            # 3-6 full sentences that must be said at the exam, precise wording
      - |-
    pitfalls:          # 1-3 typical confusions
      - wrong: |-
        right: |-
    questions:         # 3-5 open committee-style questions; level 1 recall, 2 understanding/comparison, 3 application/"why". At least one level 3.
      - level: 2
        q: |-
        a: |-          # model answer, 2-6 sentences
    quiz:              # exactly 2 single-choice, 3-4 options, plausible distractors, correct index 0-based, vary its position
      - q: |-
        options: [ ... ]
        correct: 2
        why: |-        # why the right one is right AND why the tempting one is wrong
    related: [E3.7]    # 0-4 other subtopic ids that really connect
```

## Card file
```yaml
topic: E4
cards:
  - id: e4-007         # permanent. NEVER change or reuse an existing id. New ones continue the numbering.
    sub: E4.4          # subtopic id
    type: apply        # def | formula | compare | law | trap | update | why | apply
    tier: 1            # 1 = alap (needed to pass, max ~55% of cards), 2 = mélyítő
    difficulty: 2      # 1-3
    tags: [f1]
    front: |-          # one unambiguous question; answer is unique
    back: |-           # what must be recalled: 1 fact/formula/distinction, max ~45 words. Bold the core.
    explain: |-        # 1-4 sentences: WHY it is so / how to derive or remember it. Shown under the answer.
    example: |-        # optional, concrete case or mini calculation
```
- 3-5 cards per subtopic (existing ones included), every subtopic has at least 2. Mix of types; at least a quarter of the cards `why`, `apply`, `compare` or `trap`.
- One card asks one thing. A list longer than 4 items only if the exam expects the list itself (GDPR principles, NIST traits); then also add cards that ask the meaning of single items.
- Existing cards: keep `id` and the subject of the question, improve wording, fix errors, split overloaded ones (first part keeps id, rest gets new ids). Old `note` content goes into `explain` or is dropped. No references to "main.tex", "javítás", "L586" etc.
- No yes/no fronts, no "Sorold fel" where understanding can be asked instead, front must not give away the answer.
- Card text: same Markdown subset, but no tables and no code fences.
