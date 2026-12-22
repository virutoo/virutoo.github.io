export const cases = [
  {
    goal: "Make an inherited permission explainable from a single export, with a report a second reviewer can check.",
    steps: [
      [
        "Import",
        "Start with a synthetic dataset or an authorized JSON export. The viewer works offline.",
      ],
      [
        "Graph",
        "NetworkX represents directory objects as nodes and their relationships as labeled edges.",
      ],
      [
        "Review",
        "FastAPI supplies the graph to the React viewer so a reviewer can follow group membership.",
      ],
      [
        "Report",
        "HTML supports reading and sharing. JSON preserves structure for a separate review.",
      ],
    ],
    boundary:
      "Use synthetic examples for demonstrations. Directory exports and reports can identify accounts and should stay in the authorized review environment.",
    lesson:
      "A path is only as useful as its labels. Distinguishing membership from other relationships makes the result easier to verify.",
    outcome:
      "The public release provides a graph viewer and two report formats for offline review.",
    date: "2026-12-21",
  },
  {
    goal: "Give a reviewer a short path from a summary to an owner and a concrete follow-up.",
    steps: [
      [
        "Sample",
        "A fixed fictional October snapshot supplies the review records.",
      ],
      [
        "Scope",
        "The Streamlit portfolio edition keeps the walkthrough separate from operational systems.",
      ],
      [
        "Review",
        "Selecting a record brings its owner and next action into the same view.",
      ],
      [
        "Report",
        "The sample PDF carries the fictional review into a document for discussion.",
      ],
    ],
    boundary:
      "This portfolio edition uses fictional data only. The walkthrough needs no account, scanning service or model. It cannot assess a real organization.",
    lesson:
      "An open-item count invites a follow-up question. Showing ownership beside the next action answers it directly.",
    outcome:
      "The published walkthrough connects the restore rehearsal to Finance and shows the proposed next action.",
    image: "red",
    alt: "RedPilot fictional review queue with the restore rehearsal selected and the Finance follow-up visible.",
    caption: "Published portfolio screenshot · Fictional October review",
    date: "2026-12-21",
  },
  {
    goal: "Let learners practice offline while keeping study material separate from the public application.",
    steps: [
      [
        "Local JSON",
        "The learner supplies a question file outside the public source tree.",
      ],
      [
        "Validate",
        "Python checks the structure at startup and prepares the module index.",
      ],
      [
        "Practice",
        "The browser presents topic practice or a timed session, then shows answer explanations.",
      ],
      [
        "Review",
        "Local browser storage keeps progress available for revision.",
      ],
    ],
    boundary:
      "Use only material you have permission to use. Keep personal question files and browser progress on the learner’s device.",
    lesson:
      "Keeping data outside the code release makes a tiny invented quiz enough to test the interface.",
    outcome:
      "The local dashboard loaded a single invented question in one module with no course material.",
    image: "quiz",
    alt: "Offline study app showing one question in a synthetic Data formats module before practice.",
    caption: "Local application screenshot · One synthetic question",
    date: "2026-12-20",
  },
];
