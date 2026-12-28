# Authoring guide: games (agents and humans)

Files: `data/games/*.yaml`. Content language: Hungarian. Text rules are the same as in `data/lessons/AUTHORING.md` (plain, precise, tegezés, no emoji, no filler, math in `\( \)`, block scalars `|-`).
Check: `python3 scripts/validate_content.py --games` must print 0 hiba.

Purpose: training to tell apart things that are easy to confuse, and to know the order of processes. Not trivia.

```yaml
sort:                       # "Melyik ez?"
  - id: access-models       # permanent, kebab-case, unique over all files
    title: Hozzáférés-szabályozási modellek
    subs: [E1.5]            # 1-3 subtopic ids where this is taught
    question: Melyik modell szerint dől el a hozzáférés?   # asked for every item
    options: [DAC, MAC, RBAC, ABAC]        # 3-6, short, really confusable with each other
    items:                  # 9-14 items, every option correct at least twice, order mixed
      - text: |-            # concrete case, 8-35 words; must NOT contain the option name or give it away by wording
          A főorvos csak azért látja a leletet, mert orvos beosztása van a rendszerben.
        answer: RBAC        # exactly one of options
        why: |-             # 1-2 sentences: the decisive clue, and why not the closest rival
          A jog a szerepkörhöz tartozik, nem a személyhez. ABAC akkor lenne, ha a műszak vagy a hely is számítana.
order:                      # "Rakd sorba"
  - id: kerberos-login
    title: Bejelentkezés Kerberosszal
    subs: [E1.6, E2.4]
    question: Mi történik egymás után, amikor Anna megnyit egy fájlszervert?
    steps:                  # 4-7 steps in the RIGHT order, max 16 words each
      - Anna gépe jegymegadó jegyet kér az AS-től.
    why: |-                 # 1-3 sentences: why this order, what depends on what
```

Rules
- One defensible answer only. If a case fits two options, add the deciding detail or drop it.
- Order sets: the order must be forced by logic or by the source, no two steps swappable. Steps must not contain ordering words ("először", "ezután", "végül") or numbers.
- Facts only from `sources/aldine_main.tex` or `data/lessons/*.yaml` (already checked). Legal numbers exactly from there.
- Do not reuse lesson quiz questions or examples word for word.
