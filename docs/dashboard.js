"use strict";

const data = window.benchmark;
const get = (id) => document.getElementById(id);
const fixed = (value) => value.toFixed(2);
const signed = (value) => (value >= 0 ? "+" : "") + fixed(value);

function tableRows(target, rows) {
  target.replaceChildren(...rows.map((values) => {
    const row = document.createElement("tr");
    for (const [index, value] of values.entries()) {
      const cell = document.createElement(index === 0 ? "th" : "td");
      if (index === 0) cell.scope = "row";
      cell.textContent = value;
      row.append(cell);
    }
    return row;
  }));
}

function bars(target, rows, maximum) {
  target.replaceChildren(...rows.map(([name, value]) => {
    const line = document.createElement("div");
    line.className = "barline";
    const label = document.createElement("span");
    label.textContent = name;
    const track = document.createElement("div");
    track.className = "track";
    track.setAttribute("aria-hidden", "true");
    const fill = document.createElement("div");
    fill.className = "fill";
    fill.style.width = `${100 * value / maximum}%`;
    const number = document.createElement("span");
    number.textContent = fixed(value);
    track.append(fill);
    line.append(label, track, number);
    return line;
  }));
}

const controls = document.querySelectorAll("[data-key]");

function renderProtocol(key) {
  const result = data[key];
  const description = {
    group: `${result.n_test} observations from ${result.test_studies} unseen study references. The source observations include unverified and varied curing ages.`,
    age28: `${result.n_test} observations across ${result.test_studies} study references. Each reference is held out in turn. With nine rows containing all eight predictors, this is exploratory and sensitive to individual studies.`,
    record: `${result.n_test} observations from a random row split of the mixed-age dataset. Related observations from one study may appear on both sides of the split.`,
  };
  controls.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.key === key)));
  get("protocol-description").textContent = description[key];
  get("chart-note").textContent = key === "age28"
    ? "Pooled error across the held-out studies. Models ordered by RMSE."
    : "Held-out error. Models ordered by training cross-validation RMSE.";
  bars(get("bars"), result.models.map((r) => [r.model, r.rmse]),
    Math.max(result.baseline.rmse, ...result.models.map((r) => r.rmse)));
  tableRows(get("metrics"), result.models.map((r) => [r.model, fixed(r.r2), fixed(r.rmse), fixed(r.mae)]));
  get("cv-detail").hidden = key === "age28";
  if (key !== "age28") {
    tableRows(get("cv-metrics"), result.models.map((r) => [r.model, ...["r2", "rmse", "mae"].map((metric) =>
      `${fixed(r[`cv_${metric}`])} ± ${fixed(r[`cv_${metric}_sd`])}`)]));
  }
  get("baseline").textContent = `Training-mean baseline RMSE ${fixed(result.baseline.rmse)} MPa`;
  get("diagnostics").src = `assets/${key}_diagnostics.png`;
  get("diagnostics-caption").textContent = `Diagnostics for ${result.models[0].model}. Each point is an evaluated observation.`;
}

if (data) {
  get("total").textContent = data.curation.dispositions.retained;
  get("verified").textContent = data.age28.n_test;
  get("studies").textContent = data.curation.retained_study_count;
  get("data-limits").textContent =
    `Curing age was unverified for ${data.curation.curing_age_counts.unverified} observations. Only ${data.curation.complete_predictor_rows_at_28_days} verified 28-day records supplied all eight predictors. The 28-day results are an exploratory benchmark.`;
  const explanation = data.shap;
  get("shap-context").textContent =
    `TreeSHAP describes the predictions of ${explanation.model}, selected among the two tree models by grouped cross-validation. Related soil fractions can share or shift credit for a prediction.`;
  bars(get("shap-bars"), explanation.global.map((row) => [row.feature, row.mean_abs_shap_mpa]),
    Math.max(...explanation.global.map((row) => row.mean_abs_shap_mpa), 1e-9));
  get("local-note").textContent =
    `Study ${explanation.study_id}, observation ${explanation.record_id}. Baseline ${fixed(explanation.base)} MPa, prediction ${fixed(explanation.prediction)} MPa, measured ${fixed(explanation.actual)} MPa.`;
  tableRows(get("local-results"), explanation.local.slice()
    .sort((a, b) => Math.abs(b.contribution_mpa) - Math.abs(a.contribution_mpa))
    .map((row) => [row.feature, signed(row.contribution_mpa)]));
  controls.forEach((button) => button.addEventListener("click", () => renderProtocol(button.dataset.key)));
  renderProtocol("group");
} else {
  get("protocol-description").textContent = "Results data could not be loaded.";
}
