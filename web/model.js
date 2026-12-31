/** The features the model was trained on: one per choice, and the logarithm of each amount. See features() in train.py. */
function features(application, model) {
  return Object.fromEntries(
    Object.keys(model.weights).map((name) => {
      const [field, value] = name.split("=");
      return [name, value === undefined ? Math.log(application[field]) : Number(application[field] === value)];
    }),
  );
}

/** The chance of a yes, from 0 to 1. */
export function predict(application, model) {
  const values = features(application, model);
  const sum = Object.entries(model.weights).reduce((total, [name, weight]) => total + weight * values[name], model.intercept);
  return 1 / (1 + Math.exp(-sum));
}

/** How far each answer moves the chance, compared with the average application. The biggest comes first. */
export function reasons(application, model) {
  const values = features(application, model);
  const pushes = {};
  for (const [name, weight] of Object.entries(model.weights)) {
    const [field] = name.split("=");
    pushes[field] = (pushes[field] ?? 0) + weight * (values[name] - model.averages[name]);
  }
  return Object.entries(pushes)
    .map(([field, push]) => ({ field, push }))
    .sort((a, b) => Math.abs(b.push) - Math.abs(a.push));
}
