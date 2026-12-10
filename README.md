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

every branch be expected to report for each service day listed in the app, or does each branch have its own service schedule?

i want to start working on the responsiveness of this app on smaller devices especially mobile phone.

is acknowledge fully implemented does it work perfectly

why cant i update role in developer role admins page

list all the notification features of this application

i want an animation for upcoming section "btn-secondary section-heading-badge" bell icon. i want it such that when on that section the bell icon should shake (kind of like it's ringing)

For how long do the notifications stay? Do they get deleted automatically, or are they always there until they are deleted?

In an upcoming program called Reach, say three days. I could have a program on day one by 5 p.m, day two also by 5 p.m, day three by 5 p.m, and maybe day four by 8 a.m. So how can I manage that? Explain to me how you could do that and how it will look before you build it. Let's discuss it.

        <article className="upcoming-card">
          <img srcSet="/images/slide-01-640.webp 640w, /images/slide-01-1280.webp 1280w, /images/slide-01-2048.webp 2048w" sizes="(max-width: 750px) 100vw, 33vw" decoding="async" className="upcoming-card-photo" src={Image2}
            alt="Christ Alive Power Assembly church gathering"
            loading="lazy" fetchPriority="low" width="2048" height="1365" />
          <div className="upcoming-card-details">
            <h3>Grace &amp; Glory Convention</h3>
            <dl className="upcoming-card-schedule">
              <div><dt>Date</dt><dd>Date to be announced</dd></div>
              <div><dt>Time</dt><dd>TBA</dd></div>
            </dl>
          </div>
          <p className="upcoming-card-description">
            Three days of Spirit-led worship, powerful teaching, and rich fellowship with believers
            from across the region. One of the highlights of our church year.
          </p>
        </article>
