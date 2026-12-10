<!-- FEATURES FEATURES FEATURES -->
<!-- FEATURES FEATURES FEATURES -->
<!-- FEATURES FEATURES FEATURES -->

Implemented notification features:

- Notify Branch Media Admins when church documents or Sunday hymn lyrics are published.
- Alert the General Overseer and Head Of Media when a scheduled report is missing after its 24-hour deadline. Since attendance records store a service date but not a service time, the deadline is 24 hours after the end of the scheduled service date in Nigeria time.
- Congratulate the Branch Media Admin, General Overseer, and Head Of Media when a branch sets a new all-time attendance record for a service day.

i want to be able to control the services each branch holds. the headquater branch services are (Sunday, Monday, Wednesday and Friday) but other branches services are (Sunday, Wednesday and Friday) i want to be able to set service days.

implement request data sanitization in the backend

i want to be able to create and delete new resource categories apart from the default ones. i want to be able to do that in the developer settings page only. e.g i should be able to create a "Prayer & fasting guide" and i should be able to upload the pdf and perform all other usual operations. explain how that would be

diffrentiate chorus for hymn

what happens when i delete a branch

what happens to the admin linked to a branch when i delete the branch

MAP: 10.262723092424185, 9.784401806775811

headquater should be able to record attendance
headquater should have attendance stats page

When I record an attendance and send, if there is an existing attendance for that service/day that already exists, the attendance should not be recorded.

What does “pending” mean? Is a report pending because a branch has not submitted its expected service report, or because a submitted report is awaiting review? Those are different states and produce different lists and summary counts.

every branch be expected to report for each service day listed in the app, or does each branch have its own service schedule?

i want to start working on the responsiveness of this app on smaller devices especially mobile phone.

is acknowledge fully implemented does it work perfectly

why cant i update role in developer role admins page

list all the notification features of this application

i want to make the upcoming programs section dynamic such that the head of media or headquater branch admin can post an upcoming program. a maximum of 3 programs should be posted. i also want it to have a countdown on the public site begining from when the program is posted. what do you think?

i want an animation for upcoming section "btn-secondary section-heading-badge" bell icon. i want it such that when on that section the bell icon should shake (kind of like it's ringing)

<!--
  <a href="/" className="branch-card branch-card-2 reveal-section">
    <div className="branch-card-image-container">
      <img srcSet="/images/slide-02-640.webp 640w, /images/slide-02-1280.webp 1280w, /images/slide-02-2048.webp 2048w" sizes="(max-width: 750px) 300px, 400px" loading="lazy" fetchPriority="low" decoding="async" width="2048" height="1365"
        className="branch-card-image"
        src={Slide2}
        alt=""
      />
    </div>
    <div className="branch-card-state">WUKARI</div>
    <div className="branch-card-button">
      <HugeiconsIcon icon={Location01Icon} className='branch-card-button-icon' />
      <span>Taraba</span>
    </div>
    <h3>Wukari Expressions</h3>
    <img loading="lazy" fetchPriority="low" decoding="async" width="16" height="16" alt="" src={RightUpIcon} className="branch-card-icon" />
    <div className="branch-card-box">
      Christ Alive Power Assembly Have Branches Located in Taraba State,
      Wukari To Be Precise. Learn More.
    </div>
  </a>
  <a href="/" className="branch-card branch-card-3 reveal-section">
    <div className="branch-card-image-container">
      <img srcSet="/images/slide-03-640.webp 640w, /images/slide-03-1280.webp 1280w, /images/slide-03-2048.webp 2048w" sizes="(max-width: 750px) 300px, 400px" loading="lazy" fetchPriority="low" decoding="async" width="2048" height="1365"
        className="branch-card-image"
        src={Slide3}
        alt=""
      />
    </div>
    <div className="branch-card-state">JOS</div>
    <div className="branch-card-button">
      <HugeiconsIcon icon={Location01Icon} className='branch-card-button-icon' />
      <span>Plateau</span>
    </div>
    <h3>Jos Expressions</h3>
    <img loading="lazy" fetchPriority="low" decoding="async" width="16" height="16" alt="" src={RightUpIcon} className="branch-card-icon" />
    <div className="branch-card-box">
      Christ Alive Power Assembly Have A Branch Located in Plateau
      State, Jos To Be Precise. Click To Learn More.
    </div>
  </a>
-->
