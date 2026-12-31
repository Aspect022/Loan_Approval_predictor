"""Trains the loan model, checks how good it is and saves it for the website.

    pip install -r requirements.txt
    python train.py
"""

import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.dummy import DummyClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import RepeatedStratifiedKFold, cross_validate
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import FunctionTransformer, StandardScaler

ROOT = Path(__file__).parent
CREDIT = {1.0: "good", 0.0: "bad"}

# Gender and marital status are in the data, but the model doesn't get them: they shouldn't decide
# who gets a loan, and leaving them out doesn't make the predictions worse.
CHOICES = {
    "credit": ["good", "unknown", "bad"],
    "area": ["Semiurban", "Urban", "Rural"],
    "education": ["Graduate", "Not Graduate"],
    "dependents": ["0", "1", "2", "3+"],
    "selfEmployed": ["No", "Yes"],
}
AMOUNTS = ["income", "loan", "months"]


def load(name: str) -> pd.DataFrame:
    raw = pd.read_csv(ROOT / "data" / name)
    data = pd.DataFrame(
        {
            "credit": raw.Credit_History.map(CREDIT).fillna("unknown"),
            "area": raw.Property_Area,
            "education": raw.Education,
            "dependents": raw.Dependents.fillna("0"),
            "selfEmployed": raw.Self_Employed.fillna("No"),
            "income": raw.ApplicantIncome + raw.CoapplicantIncome,
            "loan": raw.LoanAmount,
            "months": raw.Loan_Amount_Term,
        }
    )
    if "Loan_Status" in raw:
        data["approved"] = raw.Loan_Status == "Y"
    return data


def features(data: pd.DataFrame, typical: dict) -> pd.DataFrame:
    """One column per choice, and the logarithm of the amounts: doubling 2,000 matters as much as doubling 20,000."""
    columns = {f"{name}={value}": data[name] == value for name, values in CHOICES.items() for value in values}
    for name in AMOUNTS:
        columns[name] = np.log(data[name].fillna(typical[name]))
    return pd.DataFrame(columns).astype(float)


def main() -> None:
    data = load("train.csv")
    typical = data[AMOUNTS].median().to_dict()
    x, y = features(data, typical), data.approved

    model = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000))
    folds = RepeatedStratifiedKFold(n_splits=5, n_repeats=10, random_state=0)
    scores = cross_validate(model, x, y, cv=folds, scoring=["accuracy", "roc_auc"])
    always_yes = cross_validate(DummyClassifier(), x, y, cv=folds)["test_score"].mean()
    # The simplest rule there is: yes, unless the credit history is bad.
    rule = ((data.credit != "bad") == y).mean()

    model.fit(x, y)
    scaler, regression = model[0], model[1]
    weights = regression.coef_[0] / scaler.scale_
    intercept = regression.intercept_[0] - (weights * scaler.mean_).sum()

    past = data.groupby("credit").approved.agg(["sum", "count"])
    result = {
        "intercept": round(float(intercept), 6),
        "weights": {name: round(float(weight), 6) for name, weight in zip(x.columns, weights)},
        "averages": {name: round(float(mean), 6) for name, mean in x.mean().items()},
        "past": {name: {"approved": int(row["sum"]), "all": int(row["count"])} for name, row in past.iterrows()},
        "scores": {
            "accuracy": round(float(scores["test_accuracy"].mean()), 3),
            "spread": round(float(scores["test_accuracy"].std()), 3),
            "auc": round(float(scores["test_roc_auc"].mean()), 3),
            "alwaysYes": round(float(always_yes), 3),
            "creditOnly": round(float(rule), 3),
        },
    }
    (ROOT / "web" / "model.json").write_text(json.dumps(result, indent=2) + "\n", newline="\n")

    # A few new applications with Python's answers, to check that the website agrees.
    new = load("test.csv").dropna().iloc[::12].reset_index(drop=True)
    new["chance"] = model.predict_proba(features(new, typical))[:, 1].round(5)
    (ROOT / "test" / "expected.json").write_text(new.to_json(orient="records", indent=1) + "\n", newline="\n")
    print(json.dumps(result["scores"], indent=2))
    print(json.dumps(result["weights"], indent=2))
    print(result["past"])


if __name__ == "__main__":
    main()
