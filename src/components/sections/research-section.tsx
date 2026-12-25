"use client";

import React, { useRef, useState } from "react";
import {
  ProjectRow,
  ProjectDetail,
  type ProjectEntry,
} from "@/components/sections/project-entry";
import { DetailPane } from "@/components/ui/detail-pane";
import { useReportSelection } from "@/components/ui/selection-context";
import { Reveal } from "@/components/motion/reveal";
import { useOpenEntry } from "@/lib/open-entry";

/**
 * Ongoing work. The wearable pre-screening entry is kept deliberately high
 * level: the aim and the shape of the approach, with no datasets under
 * data-use agreements, unpublished results, collaborators or study details.
 */
const CURRENT: ProjectEntry[] = [
  {
    id: "petct-robust-seg",
    title: "PET/CT Segmentation Robustness",
    tagline: "How six models hold up as scan quality drops",
    period: "2026–present",
    problem:
      "Lesion segmentation models are usually scored on clean scans, but real images can be low-resolution, noisy or missing a modality.\n\nWhich models hold up?",
    approach:
      "I benchmarked six models on the public autoPET FDG data, training on all cancer types and testing without retraining on lung cancer and lesion-free studies under 15 conditions fixed in advance.\n\nYOLO26-seg scored best on clean scans (Dice 0.650) but collapsed under noise (0.064). ResEncL held up best on average across degraded scans (0.521). Augmentation raised DynUNet's worst case from 0.391 to 0.471. No model worked without PET.\n\nThe comparison isn't like for like: YOLO26-seg had far more training and started from pretrained weights, and each model was trained with one seed.\n\nI also built a local viewer that runs the trained models on a study and compares their predictions with the ground truth. No data is uploaded.\n\nThis work is ongoing. Worked with Ravikant Sharma and Rishav Kumar.",
    links: [
      { label: "Code", href: "https://github.com/h4444n55555/petct-robust-seg" },
      { label: "Viewer", href: "https://github.com/h4444n55555/petct-viewer" },
    ],
  },
  {
    id: "wearable-prescreening",
    title: "Wearable Medical Pre-screening",
    listTitle: "Wearable Pre-screening",
    tagline: "Flagging who may need a check-up from consumer-device signals",
    period: "2026–present",
    problem:
      "Many people only learn they needed a clinical check-up after the fact, while others pay for check-ups they didn't need.\n\nConsumer wearables already record heart rate and related signals every day, which could help decide who should be seen first.",
    approach:
      "I built an 8-step pipeline and ran it end to end on smartwatch data (heart rate, HRV, sleep and activity) from 120 people in two public datasets. It turns those signals into a flag for whether someone should get a check-up.\n\nA language model running locally suggests possible causes, and any cause the evidence doesn't support is thrown out. The model never decides the flag itself.\n\nA manuscript is under review, and the work is ongoing.\n\nIt is a triage aid, never a diagnosis.",
  },
];

const PROJECTS: ProjectEntry[] = [
  {
    id: "whispr-hallucinations",
    title: "Reducing Hallucinated Transcripts in Whisper via Hallucination Space Projection",
    listTitle: "Whisper Hallucinations",
    tagline: "Training-free fix for Whisper inventing text on non-speech audio",
    period: "2026",
    problem:
      "Whisper's decoder can produce fluent but invented text, like \"thank you\" or \"thanks for watching\", when a clip has no speech at all. The right transcript there is empty, so any output is a hallucination.\n\nThe question is how much a fix reduces this, and what it costs on real speech.",
    approach:
      "A re-implementation of hallucination space projection (Abbasihafshejani and Jadliwala, 2026). Whisper is run on non-speech clips, and its decoder hidden states are split into those that hallucinate and those that stay correctly empty. An SVD of their difference gives a small subspace.\n\nAt inference the hidden state is pushed out of that subspace, which raises Whisper's own no-speech probability so its standard threshold rejects the output. It needs no retraining, voice activity detector or phrase list.\n\nI reproduced the method on Whisper small: a 3.14% hallucination rate on non-speech audio, against 3.07% published. Tuning the edited layer and rank cut it from 28.41% for plain Whisper to 1.27%.\n\nI also tested a baseline the paper leaves out, a lower no-speech threshold, which did better still (0.87%, 5.93% word error rate).\n\nI also tried an affine variant of the projection, which moves the hidden state to the average of the correctly empty clips instead of to zero. It generalised poorly: 4.0% hallucinations on development data, but 12.6% on held-out clips.\n\nAn interactive demo, run locally from the repo, puts a clip through all five methods and shows why each one keeps or rejects it.\n\nWorked with Ravikant Sharma.",
    links: [
      { label: "Paper", href: "https://arxiv.org/abs/2609.04561" },
      { label: "Code", href: "https://github.com/h4444n55555/Reducing-Hallucinations-in-Whispr" },
      { label: "Report", href: "https://github.com/h4444n55555/Reducing-Hallucinations-in-Whispr/blob/main/report/Whisper_HalluSpace_Report.pdf" },
      { label: "Demo", href: "https://github.com/h4444n55555/Reducing-Hallucinations-in-Whispr#interactive-demo" },
    ],
  },
  {
    id: "sentence-embeddings",
    title: "Multilingual Sentence Embeddings",
    listTitle: "Multilingual Embeddings",
    tagline: "Evaluating embedding models across languages",
    period: "Jun–Jul 2026",
    problem:
      "Sentence embedding models are trained and judged mostly on high-resource languages, so it's unclear how well they hold up across a diverse set of languages.",
    approach:
      "A research internship at IIT Ropar, advised by Dr. Loitongbam Gyanendro Singh.\n\nI evaluated multilingual sentence embedding models trained with a contrastive loss, which pulls sentences with the same meaning together and pushes the rest apart, across diverse linguistic datasets.\n\nI then extended the embeddings to machine translation for low-resource languages.",
  },
];

export const ResearchSection: React.FC = () => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const listRef = useRef<HTMLElement>(null);
  const selected = [...CURRENT, ...PROJECTS].find((p) => p.id === selectedId) ?? null;

  // Lets the shared backdrop know whether this section is open.
  useReportSelection("research", selectedId !== null);
  useOpenEntry("research", (id) => [...CURRENT, ...PROJECTS].some((p) => p.id === id), setSelectedId);

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-14">
      {/* Left: project list */}
      <nav
        ref={listRef}
        aria-label="Research projects"
        className="lg:border-r lg:border-border lg:pr-10"
      >
        <ul className="flex flex-col">
          {PROJECTS.map((project, i) => (
            <Reveal as="li" key={project.id} index={i}>
              <ProjectRow
                entry={project}
                isActive={project.id === selectedId}
                onToggle={() =>
                  setSelectedId((current) =>
                    current === project.id ? null : project.id,
                  )
                }
              />
            </Reveal>
          ))}
          {/* Ongoing work: a separate group, set apart from the finished
              projects above rather than listed with them. */}
          <li className="mt-10">
            <p className="px-2 pb-2 font-mono text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Currently working on
            </p>
            <ul className="flex flex-col">
              {CURRENT.map((project, i) => (
                <Reveal as="li" key={project.id} index={i}>
                  <ProjectRow
                    entry={project}
                    isActive={project.id === selectedId}
                    onToggle={() =>
                      setSelectedId((current) =>
                        current === project.id ? null : project.id,
                      )
                    }
                  />
                </Reveal>
              ))}
            </ul>
          </li>
        </ul>
      </nav>

      {/* Right: detail pane for the selected project, or an idle prompt
          when nothing's picked yet. */}
      <DetailPane selectedId={selectedId} listRef={listRef} sideBySide="lg">
        <ProjectDetail entry={selected} />
      </DetailPane>
    </div>
  );
};
