import facts from './resume.json'
import metadata from './metadata.json'
export const projects = [
{
 slug:'ad-attack-path-analyzer', type:'Identity security',
 summary:'Model Active Directory relationships offline and export findings for review.',
 question:'Who inherits access through a nested group?',
 problem:'A group list shows direct members. To explain why an account appears in an access review, a reviewer may need to trace several levels of membership across different lists.',
 design:'The application reads exported JSON or synthetic examples into a NetworkX graph. FastAPI connects the graph to a React interface. Reviewers can follow relationships visually and export the findings as HTML or JSON.',
 limit:'Working offline keeps the review separate from the live directory. The tradeoff is freshness. A membership change after the export will be missing from the graph.',
 example:'Start with a synthetic account in a reporting group nested inside a finance group. Compare the names and order of the relationships in the graph with the exported report. The report should give a colleague enough context to check the original records.',
 note:'graphs'
},
{
 slug:'redpilot-ai',type:'Security reviews',
 summary:'Connect a fictional security review to the team responsible for each follow-up.',
 question:'What happens after the review meeting?',
 problem:'A summary can tell a manager how many items are open while leaving the next step unclear. The portfolio edition uses a fictional October review to make that handoff visible.',
 design:'The Streamlit walkthrough starts with four open items. A reviewer can follow the restore rehearsal item to Finance and explain what the team needs to do next. The sample PDF makes the review available outside the app.',
 limit:'The local demo is repeatable without an account, scanner or AI model. Its priorities are fictional and cannot establish the security posture of a real organization.',
 example:'Open the walkthrough linked in the README. Read the executive summary, then find the Finance follow-up. Try explaining the owner and next step to a colleague without showing the dashboard.'
},
{
 slug:'ceh-v13-exam-simulator',type:'Learning tools',
 summary:'Practice by topic and review mistakes offline with a personal question bank.',
 question:'How can a study app work without bundled questions?',
 problem:'I wanted learners to reuse the simulator with their own material. Shipping a fixed question bank would tie the interface to a single set of study notes.',
 design:'A local Python server accepts a path to a JSON file outside the repository. The browser handles practice sessions, timed exams and explanation review. The public release contains the application code.',
 limit:'The learner supplies compatible questions and needs a browser with local storage enabled. This is an independent study project, unaffiliated with EC-Council.',
 example:'Create a small practice file in the documented format. Answer one question incorrectly, review the explanation and mark it for another attempt. That short sequence exercises the feedback loop.',
 note:'simulator'
}
].map(p=>({...p,...facts.projects[p.slug],tag:metadata[p.slug].tag,stars:metadata[p.slug].stars,forks:metadata[p.slug].forks,repo:'https://github.com/virutoo/'+p.slug}))
