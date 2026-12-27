import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ArrowUpRight, FolderKanban } from "lucide-react";
import { ProjectCreation } from "@/components/research/research-creation-forms";

export default async function ProjectsPage() {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("research_projects")
    .select("id,name,description,status,visibility,created_at,updated_at")
    .order("updated_at", { ascending: false })
    .limit(100);

  const projects = data ?? [];
  const active = projects.filter((project) => project.status === "active").length;
  const completed = projects.filter((project) => project.status === "completed").length;
  const archived = projects.filter((project) => project.status === "archived").length;

  return (
    <main className="st-research-page">
      <header className="st-research-hero">
        <span className="st-research-eyebrow">SKYTRACE / RESEARCH / COLLABORATION</span>
        <h1>Questions become<br /><em>research.</em></h1>
        <p>
          Organise scientific investigations, define a shared objective and
          bring observations, datasets and analysis into one traceable project.
        </p>
        <div className="st-research-hero__footer">
          <span>RESEARCH PROJECT REGISTER</span>
          <span>{projects.length} RECORDS VISIBLE TO THIS ACCOUNT</span>
        </div>
      </header>

      <section className="st-research-metrics">
        <div><strong>{projects.length}</strong><span>PROJECTS</span></div>
        <div><strong>{active}</strong><span>ACTIVE</span></div>
        <div><strong>{completed}</strong><span>COMPLETED</span></div>
        <div><strong>{archived}</strong><span>ARCHIVED</span></div>
      </section>

      <ProjectCreation />

      <section className="st-research-register">
        <div className="st-research-register__heading">
          <div>
            <span className="st-research-eyebrow">01 / YOUR INVESTIGATIONS</span>
            <h2>Research <em>register.</em></h2>
            <p>Projects available to your account under the current database access policies.</p>
          </div>
          <FolderKanban size={25} strokeWidth={1.2} />
        </div>

        {error ? (
          <p className="st-research-empty">Project records could not be loaded. Check the database connection and your access permissions.</p>
        ) : projects.length === 0 ? (
          <div className="st-research-empty">
            <span>NO PROJECTS HAVE BEEN CREATED</span>
            <p>Start with a focused scientific question. Give it a scope, record the objective and use the project as the home for related work.</p>
          </div>
        ) : (
          <div className="st-project-list">
            {projects.map((project, index) => (
              <article className="st-project-row" key={project.id}>
                <span className="st-project-row__index">{String(index + 1).padStart(2, "0")}</span>
                <div className="st-project-row__main">
                  <div className="st-project-row__title">
                    <h3>{project.name}</h3>
                    <span className={"st-project-state st-project-state--" + project.status}>{project.status}</span>
                  </div>
                  <p>{project.description || "No research objective has been added yet."}</p>
                  <div className="st-project-row__meta">
                    <span>{project.visibility.toUpperCase()} VISIBILITY</span>
                    <span>CREATED {new Date(project.created_at).toLocaleDateString()}</span>
                    <span>UPDATED {new Date(project.updated_at).toLocaleDateString()}</span>
                  </div>
                </div>
                <span className="st-project-row__arrow"><ArrowUpRight size={17} /></span>
              </article>
            ))}
          </div>
        )}
      </section>
      <p className="st-research-disclaimer">Project records are stored in Supabase and governed by the signed-in user&apos;s row-level permissions. Project membership is created by the database owner-membership trigger.</p>
    </main>
  );
}
