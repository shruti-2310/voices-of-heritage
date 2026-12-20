export default function About() {
  return (
    <div className="container page">
      <h1>About &amp; Guidelines</h1>

      <section className="card">
        <h2>Our mission</h2>
        <p>
          Voices of Heritage is a digital archive of oral history. We record, organise and protect the
          stories, traditions, dialects and lived experiences shared by elders and community members, so
          that future generations can still hear them in the original voice.
        </p>
        <ul>
          <li>Preserve oral traditions and cultural stories digitally</li>
          <li>Build one central archive of recorded oral histories</li>
          <li>Connect generations through shared knowledge</li>
          <li>Document diverse regional and cultural narratives</li>
        </ul>
      </section>

      <section className="card">
        <h2>Consent &amp; ethics</h2>
        <p>Every recording must follow these rules before it is submitted:</p>
        <ol>
          <li><strong>Informed consent.</strong> The narrator must know the story will be stored in a public archive and agree to it.</li>
          <li><strong>Authentic source.</strong> Stories must come directly from elders or community members — not copied from books or the internet.</li>
          <li><strong>Respect.</strong> No hate speech, abuse or content that disrespects any community, religion or person.</li>
          <li><strong>Privacy.</strong> Do not share phone numbers, addresses or private details of other people without their permission.</li>
          <li><strong>Right to withdraw.</strong> A narrator can ask for their story to be removed at any time.</li>
        </ol>
      </section>

      <section className="card">
        <h2>How we review stories</h2>
        <p>
          Every submitted story is reviewed by an admin for authenticity, audio/video quality and
          respectful content. Approved stories are published; rejected stories come back with a note
          explaining why, so you can fix and resubmit.
        </p>
      </section>

      <section className="card">
        <h2>Tips for a good recording</h2>
        <ul>
          <li>Sit in a quiet room and keep the phone close to the speaker.</li>
          <li>Let the narrator speak at their own pace — there is no hurry.</li>
          <li>Start by saying the narrator's name, village/town and the date.</li>
          <li>Record in the language the narrator is most comfortable with.</li>
        </ul>
      </section>
    </div>
  );
}
