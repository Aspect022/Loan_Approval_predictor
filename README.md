# Loan approval predictor

Fill in a loan application and see what a model trained on 614 past decisions would say, and why. Everything runs in the browser.

**[Try it here](https://aspect022.github.io/Loan_Approval_predictor/)**

[![Watch the demo](docs/cover.webp)](https://github.com/Aspect022/Loan_Approval_predictor/releases/tag/demo-video)

![A loan application form next to a stamp that says Likely yes, 87% chance of approval](docs/loan.webp)

## What it shows

| Rule | Right |
| --- | --- |
| Always say yes | 69% |
| Yes, unless the credit history is bad | 81% |
| Logistic regression with every answer on the form | 81% |

The credit history decides almost everything: 80% of applicants with a good one were approved, and 8% of those with a bad one. Income, education and the rest add next to nothing on this dataset.

The model's score is the average over 50 test sets it wasn't trained on (5 folds, repeated 10 times), give or take 2 points.

Gender and marital status are in the data too. The model doesn't use them, because they shouldn't decide who gets a loan, and leaving them out didn't make it any less accurate.

## How it works

1. [`train.py`](train.py) cleans the data, trains the model, tests it and saves its weights to `web/model.json`.
2. [`web/model.js`](web/model.js) uses those weights to work out the chance in the browser, and how far each answer moved it.
3. The [tests](test/model.test.js) check that the website gives the same answers as Python.

[`notebook/main.ipynb`](notebook/main.ipynb) has the first version of the project, a random forest that is right 77% of the time on a single test set.

## Run it

```bash
pip install -r requirements.txt
python train.py

node --test
python -m http.server -d web
```

Then open http://localhost:8000. The website is a static folder, so it also works on Vercel with `web` as the root directory.

## Data

614 applications with a decision and 367 without, from the public Loan Prediction practice dataset. It's small and says nothing about where it came from, so this is a study project, not something to base a real decision on.

## License

[MIT](LICENSE)
