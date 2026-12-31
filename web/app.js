import { predict, reasons } from "./model.js";

const $ = (selector) => document.querySelector(selector);
const form = $("form");
const model = await (await fetch("./model.json")).json();
const percent = (value) => `${Math.round(value * 100)}%`;

const NAMES = {
  credit: "Credit history",
  income: "Income",
  loan: "Size of the loan",
  months: "Time to pay back",
  area: "Where the property is",
  education: "Education",
  dependents: "Dependents",
  selfEmployed: "Self-employed",
};
const GROUPS = { good: "Good credit history", unknown: "Not known", bad: "Bad credit history" };

$(".reasons").innerHTML = Object.entries(NAMES)
  .map(([field, name]) => `<li data-field="${field}"><span>${name}</span><span class="bar"><i></i></span><span class="effect"></span></li>`)
  .join("");

$(".groups").innerHTML = Object.entries(GROUPS)
  .map(([credit, name]) => {
    const { approved, all } = model.past[credit];
    const squares = `<i class="yes"></i>`.repeat(approved) + "<i></i>".repeat(all - approved);
    return `<figure data-credit="${credit}" style="flex-grow:${all}">
      <figcaption><strong>${name}</strong><span>${approved} of ${all} approved</span></figcaption>
      <div class="squares" aria-hidden="true">${squares}</div>
    </figure>`;
  })
  .join("");

const { accuracy, alwaysYes, creditOnly } = model.scores;
$(".finding").textContent = `A one-line rule, “yes, unless the credit history is bad”, is right ${percent(creditOnly)} of the time. The model, with every answer on the form, ${percent(accuracy) === percent(creditOnly) ? "does no better" : `gets ${percent(accuracy)}`}.`;
$(".scores").textContent = `Tested on applications it hadn't seen, the model was right ${percent(accuracy)} of the time. Always saying yes would be right ${percent(alwaysYes)} of the time, because most people were approved. So it's better than guessing, but nearly all of that comes from the credit history.`;

function show() {
  // Keep the last answer while a number is missing or out of range.
  if (!form.checkValidity()) return;
  const application = Object.fromEntries(new FormData(form));
  for (const amount of ["income", "loan", "months"]) application[amount] = Number(application[amount]);

  const chance = predict(application, model);
  const yes = chance >= 0.5;
  document.body.classList.toggle("no", !yes);
  $(".stamp").textContent = yes ? "Likely yes" : "Likely no";
  $(".chance strong").textContent = percent(chance);

  const pushes = Object.fromEntries(reasons(application, model).map(({ field, push }) => [field, push]));
  for (const row of $(".reasons").children) {
    const push = pushes[row.dataset.field];
    const strength = Math.abs(push);
    row.querySelector("i").style.cssText = `width:${Math.min(strength / 3, 1) * 50}%;${push < 0 ? "right:50%" : "left:50%"}`;
    row.classList.toggle("against", push < 0);
    row.querySelector(".effect").textContent = strength < 0.05 ? "No difference" : `${strength < 0.4 ? "A little" : strength < 1.2 ? "Clearly" : "Strongly"} ${push < 0 ? "against" : "for"}`;
  }
  for (const group of $(".groups").children) group.classList.toggle("yours", group.dataset.credit === application.credit);
}

form.addEventListener("input", show);
form.addEventListener("submit", (event) => event.preventDefault());
form.addEventListener("focusout", (event) => event.target.reportValidity?.());
show();
