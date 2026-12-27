import { useMemo, useState } from 'react';

// LOCAL TRAINING DATA

const categories = [
  {
    en: 'Delivery delayed',
    hi: 'डिलीवरी में देरी',
    examples: [
      'delivery delayed late expected date not arrived waiting',
      'parcel overdue shipment delayed still waiting',
      'डिलीवरी में देरी अभी तक नहीं आया',
      'parcel late hai abhi tak nahi aaya deri'
    ]
  },
  {
    en: 'Wrong delivery address / location',
    hi: 'गलत डिलीवरी पता / जगह',
    examples: [
      'parcel delivered wrong address incorrect location',
      'delivered to another house wrong destination',
      'गलत पता दूसरी जगह डिलीवरी',
      'galat address dusri jagah bhej diya'
    ]
  },
  {
    en: 'Address or phone correction request',
    hi: 'पता या मोबाइल सुधार का अनुरोध',
    examples: [
      'change address update mobile phone number correction',
      'incorrect contact number modify shipping address',
      'मोबाइल नंबर बदलना पता सुधारना',
      'mobile number badalna address change karna'
    ]
  },
  {
    en: 'Order cancellation problem',
    hi: 'ऑर्डर कैंसिल करने में समस्या',
    examples: [
      'cancel order cancellation request refused',
      'unable to cancel purchase cancellation problem',
      'ऑर्डर कैंसिल रद्द नहीं हो रहा',
      'order cancel nahi ho raha cancellation'
    ]
  },
  {
    en: 'Parcel lost',
    hi: 'पार्सल खो गया',
    examples: [
      'parcel lost cannot locate shipment disappeared',
      'consignment missing during transit',
      'पार्सल खो गया लापता',
      'parcel kho gaya gayab ho gaya'
    ]
  },
  {
    en: 'Parcel damaged or tampered',
    hi: 'पार्सल खराब या छेड़छाड़ हुआ',
    examples: [
      'parcel damaged broken crushed tampered opened seal',
      'package torn damaged goods broken packaging',
      'पार्सल खराब टूटा पैकेट फटा छेड़छाड़',
      'parcel tuta damaged packet phata hua'
    ]
  },
  {
    en: 'Wrong or missing item',
    hi: 'गलत या सामान गायब',
    examples: [
      'wrong product received missing item incomplete order',
      'different item incorrect product empty box',
      'गलत सामान मिला वस्तु गायब',
      'galat product mila saman missing hai'
    ]
  },
  {
    en: 'Delivery agent behaviour',
    hi: 'डिलीवरी एजेंट का व्यवहार',
    examples: [
      'delivery agent rude abusive behaviour misconduct',
      'courier person threatened insult harassment',
      'डिलीवरी एजेंट बदतमीजी दुर्व्यवहार',
      'delivery boy badtameezi gali rude behaviour'
    ]
  },
  {
    en: 'False delivery attempt',
    hi: 'बिना आए डिलीवरी प्रयास दिखाना',
    examples: [
      'false delivery attempt fake customer unavailable',
      'no delivery attempt agent never visited marked attempted',
      'बिना आए डिलीवरी प्रयास गलत स्टेटस',
      'bina aaye delivery attempt dikha diya fake'
    ]
  }
];

const stopWords = new Set([
  'a', 'an', 'the', 'is', 'was', 'my',
  'me', 'i', 'and', 'to', 'of', 'in',
  'parcel', 'delivery', 'order',
  'hai', 'ka', 'ki', 'ke', 'ko',
  'mein', 'mera', 'mere',
  'का', 'की', 'के', 'में', 'है',
  'मेरा', 'मेरे', 'पार्सल', 'डिलीवरी'
]);

function tokenize(text) {
  return (
    text
      .normalize('NFKC')
      .toLowerCase()
      .match(/[\p{L}\p{M}\p{N}]+/gu) || []
  ).filter(word => !stopWords.has(word));
}

// TRAIN MULTINOMIAL NAIVE BAYES MODEL

const vocabulary = new Set();

const model = categories.map(category => {
  const frequencies = new Map();
  let totalWords = 0;

  category.examples.forEach(example => {
    tokenize(example).forEach(word => {
      vocabulary.add(word);

      frequencies.set(
        word,
        (frequencies.get(word) || 0) + 1
      );

      totalWords++;
    });
  });

  return {
    ...category,
    frequencies,
    totalWords
  };
});

// PREDICT CATEGORY LOCALLY

function predictCategory(text, issues) {
  const words = [...new Set(tokenize(text))]
    .filter(word => vocabulary.has(word));

  if (words.length === 0) {
    return null;
  }

  const predictions = model.map(category => {
    let score = 0;

    words.forEach(word => {
      const frequency =
        category.frequencies.get(word) || 0;

      score += Math.log(
        (frequency + 1) /
        (category.totalWords + vocabulary.size)
      );
    });

    return {
      category,
      score
    };
  });

  predictions.sort((a, b) => b.score - a.score);

  const best = predictions[0];
  const second = predictions[1];

  const issue = issues.find(
    value =>
      value === best.category.en ||
      value === best.category.hi
  );

  if (!issue || best.score - second.score < 0.45) {
    return null;
  }

  return {
    issue,
    limitedMatch: words.length < 3
  };
}

// COMPLAINT DESCRIPTION FORMATTER

function prepareDescription(problem, relief, lang) {
  const details = problem.trim();

  const solution = relief.trim();

  if (lang === 'hi') {
    return [
      'शिकायत का विवरण:',
      details,
      '',
      solution
        ? `अनुरोधित समाधान:\n${solution}`
        : ''
    ].filter((value, index) =>
      value || index === 2
    ).join('\n').trim();
  }

  return [
    'Problem Description:',
    details,
    '',
    solution
      ? `Requested Resolution:\n${solution}`
      : ''
  ].filter((value, index) =>
    value || index === 2
  ).join('\n').trim();
}

// COMPLAINT ASSISTANT COMPONENT

export default function ComplaintAssistant({
  lang = 'en',
  issues = [],
  description = '',
  onApply
}) {
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState('');
  const [relief, setRelief] = useState('');
  const [message, setMessage] = useState('');

  const hi = lang === 'hi';

  const prediction = useMemo(
    () => predictCategory(problem, issues),
    [problem, issues]
  );

  const improved = useMemo(
    () => prepareDescription(problem, relief, lang),
    [problem, relief, lang]
  );

  function applyDescription() {
    if (
      problem.trim().length < 10 ||
      improved.length > 3000
    ) {
      return;
    }

    onApply?.({
      description: improved
    });

    setMessage(
      hi
        ? 'विवरण शिकायत फॉर्म में जोड़ दिया गया है।'
        : 'Description added to complaint form.'
    );
  }

  function applyCategory() {
    if (!prediction) return;

    onApply?.({
      issueType: prediction.issue
    });

    setMessage(
      hi
        ? 'सुझाई गई श्रेणी फॉर्म में जोड़ दी गई है।'
        : 'Suggested category added to complaint form.'
    );
  }

  return (
    <div
      className="complaint-form"
      style={{ marginBottom: '25px' }}
    >
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            PARCELRAKSHAK INTELLIGENT ASSISTANCE
          </p>

          <h2>
            {hi
              ? 'शिकायत सहायक'
              : 'Intelligent Complaint Assistant'}
          </h2>

          <p>
            {hi
              ? 'शिकायत की श्रेणी पहचानें और विवरण तैयार करें।'
              : 'Get a category suggestion and prepare a structured complaint description.'}
          </p>
        </div>
      </div>

      <button
        type="button"
        className="button button-muted"
        onClick={() => {
          if (!open) setProblem(description);
          setOpen(value => !value);
          setMessage('');
        }}
      >
        {open
          ? hi ? 'सहायक बंद करें' : 'Close Assistant'
          : hi ? 'सहायक खोलें' : 'Open Complaint Assistant'}
      </button>

      {open && (
        <div style={{ marginTop: '20px' }}>
          <div className="form-grid">

            <label className="full-width">
              {hi
                ? 'अपनी समस्या बताएं'
                : 'Describe Your Problem'}

              <textarea
                rows={5}
                maxLength={3000}
                value={problem}
                onChange={e => {
                  setProblem(e.target.value);
                  setMessage('');
                }}
                placeholder={
                  hi
                    ? 'हिंदी या English में लिखें...'
                    : 'Write in English, Hindi or Roman Hindi...'
                }
              />
            </label>

            <label className="full-width">
              {hi
                ? 'आप क्या समाधान चाहते हैं?'
                : 'Requested Solution (Optional)'}

              <textarea
                rows={3}
                maxLength={1000}
                value={relief}
                onChange={e => {
                  setRelief(e.target.value);
                  setMessage('');
                }}
                placeholder={
                  hi
                    ? 'अपना अनुरोधित समाधान लिखें'
                    : 'Describe the help you need'
                }
              />
            </label>

          </div>

          {problem.trim().length >= 10 && (
            <>
              <div
                className="feature-card"
                style={{ marginTop: '20px' }}
              >
                <h3>
                  {hi
                    ? 'सुझाई गई शिकायत श्रेणी'
                    : 'Suggested Complaint Category'}
                </h3>

                {prediction ? (
                  <>
                    <strong style={{ color: '#128765' }}>
                      {prediction.issue}
                    </strong>

                    {prediction.limitedMatch && (
                      <p>
                        {hi
                          ? 'सीमित जानकारी — श्रेणी जांच लें।'
                          : 'Limited matching information. Please verify the suggestion.'}
                      </p>
                    )}

                    <button
                      type="button"
                      className="button button-muted"
                      style={{ marginTop: '15px' }}
                      onClick={applyCategory}
                    >
                      {hi
                        ? 'श्रेणी का उपयोग करें'
                        : 'Use Suggested Category'}
                    </button>
                  </>
                ) : (
                  <p>
                    {hi
                      ? 'स्पष्ट श्रेणी नहीं मिली। स्वयं श्रेणी चुनें।'
                      : 'No clear category detected. Select the category manually.'}
                  </p>
                )}
              </div>

              <div style={{ marginTop: '20px' }}>
                <label>
                  {hi
                    ? 'तैयार शिकायत विवरण'
                    : 'Prepared Complaint Description'}

                  <textarea
                    rows={9}
                    readOnly
                    value={improved}
                  />
                </label>

                <p>
                  {improved.length} / 3000 characters
                </p>

                {improved.length > 3000 && (
                  <div className="alert error-alert">
                    Please shorten the description.
                  </div>
                )}

                <button
                  type="button"
                  className="button button-primary"
                  disabled={improved.length > 3000}
                  onClick={applyDescription}
                >
                  {hi
                    ? 'इस विवरण का उपयोग करें'
                    : 'Use Prepared Description'}
                </button>
              </div>
            </>
          )}

          {message && (
            <div className="alert success-alert">
              {message}
            </div>
          )}

          <p style={{
            fontSize: '12px',
            color: '#6b7d8c',
            marginTop: '20px',
            lineHeight: '1.7'
          }}>
            {hi
              ? 'यह स्थानीय मॉडल का सुझाव है। शिकायत जमा करने से पहले जानकारी जांच लें। आपका विवरण किसी बाहरी AI सेवा को नहीं भेजा जाता है।'
              : 'Suggestions use a small locally trained classification model. Review all details before submission. No complaint text is sent to an external AI service.'}
          </p>

        </div>
      )}

    </div>
  );
}