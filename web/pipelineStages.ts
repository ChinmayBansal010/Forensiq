export const PIPELINE_STAGES = [
    "UPLOAD",
    "EXTRACT_FRAMES",
    "SFM",
    "GAUSSIAN_SPLATTING",
    "DETECTION",
    "TRAJECTORIES",
    "TIMELINE",
    "COMPLETED",
];

export function stageProgress(stage?: string) {
    if (!stage) return 0;
    const index = PIPELINE_STAGES.indexOf(stage);
    if (index === -1) return 0;
    return Math.round(((index + 1) / PIPELINE_STAGES.length) * 100);
}
