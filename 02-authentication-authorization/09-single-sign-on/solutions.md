# Single Sign-On — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Once. The second application's redirect finds the IdP cookie.

**2.** Asking on each request would be slow and make the IdP a dependency of every click.

**3.** Under the IdP's domain. App A cannot read it. That separation is what makes redirects necessary.

## B. Build

**4.** The audience check.

**5.** The IdP remembers which apps each user visited. On logout it POSTs a signed message to each, and they delete the sessions of that user.

**6.** A table `(tenant, group, role)`. Calculate the role at each login, so removing somebody from the group takes effect.

**7.** Look up the domain in `verified_domains → tenant → connection`. If there is none, show the normal login. Do not reveal which companies are customers.

## C. Reason

**8.** Up to 30 days later, without SCIM or back-channel logout. Deactivation must end sessions and API tokens.

**9.** Refuse. Only domains that Evil has verified may come through Evil's connection.

**10.** A break-glass administrator with separate strong credentials, monitored and rarely used.
