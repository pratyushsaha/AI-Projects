# Course project demos

Two course projects from IIM Ahmedabad, each turned into one screen you can play with.

## How many real photos does an AI need?

**[Play the demo](https://ai-projects-course-demos.vercel.app/ships)**

[![Moving from AI-made to real training photos](docs/ships.gif)](https://ai-projects-course-demos.vercel.app/ships)

Spotting ships in satellite photos needs hundreds of hand-labelled images. ChatGPT can make look-alikes cheaply, so how many real ones do you still need?

- **What we did:** trained the same model on 800 photos each time, and changed only the share that was real.
- **What we found:** 160 real photos plus 640 AI-made ones came close to 800 real ones. Below that, mistakes rose quickly.
- **What it doesn't show:** the test photos came from two Californian bays, so a new port would need its own check. The model had also learned from everyday photos first, and the result depends on that.

"Mistakes in every 1,000 tries" is 1 − AUC: how often the model scores a photo without a ship above one with a ship. Each figure is the average of five runs on 200 real test photos.

## Which mistakes should a bank make?

**[Play the demo](https://ai-projects-course-demos.vercel.app/loans)**

[![Changing the cut-off and the cost of a bad loan](docs/loans.gif)](https://ai-projects-course-demos.vercel.app/loans)

A lender can refuse good customers or approve bad loans. The right balance depends on what each mistake costs.

- **What we did:** ranked loan applicants by risk, using their past borrowing and repayments.
- **What we found:** the riskiest 10% held 32% of the people who struggled to repay, 3.2 times what picking at random would catch. When a bad loan costs more, it pays to refuse more people.
- **What is assumed:** every loan is ₹100, a good one earns ₹10, and a bad one loses the amount you set. The report used ₹45. These are not a real lender's figures.

The ranking results come from 61,503 applicants the final model wasn't trained on, scaled to 1,000. Five of the points were read from the report's chart, so they are accurate to about half a percentage point. No applicant data is included here.

## Run it

It is plain HTML, CSS and JavaScript, with nothing to install:

```
cd course-demos
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Credits

- Photos: see [ships/photos/LICENSE.md](ships/photos/LICENSE.md).
- Loan data: [Home Credit Default Risk](https://www.kaggle.com/c/home-credit-default-risk), Kaggle, 2018.
- Font: Anek Latin, under the [SIL Open Font License](fonts/LICENSE).
