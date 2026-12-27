# SpaceBits

[![Build static site](https://github.com/jslow421/spacebits-web-next/actions/workflows/build.yml/badge.svg?branch=main)](https://github.com/jslow421/spacebits-web-next/actions/workflows/build.yml)

[SpaceBits](https://www.spacebits.net/) is a Next.js static site served from Amazon S3 through CloudFront.

## Local development

Use Node.js 22 and run `npm ci` followed by `npm run dev`. Open [localhost:3000](http://localhost:3000). Run `npm run lint`, `node --experimental-strip-types --test tests/*.test.mjs` and `npm run build` to check the project and generate `out/`.

## ISS tracker and space weather

The homepage cards, navigation links and pages share independent [feature flags](features.ts). Before enabling either feature, verify that its public endpoint returns a valid snapshot with CORS from the site. The ISS card on the homepage and Tonight page downloads the trajectory only after the visitor chooses a location. To test locally, change the corresponding flag and rebuild. A disabled page still exports its clean URL and makes no feed request.

- [ISS Tracker](https://github.com/jslow421/SpaceBits-services/blob/eefa90926b0a3d8d9d4f82f7f98bfff570f84159/docs/plans/iss.md) uses `/iss`. Pass calculations and location stay in browser memory. The tracker uses Astronomy Engine for the J2000 rotation and Sun position, approximates UT1 with UTC and omits polar motion. Check the position and sighting fixtures before rollout. Estimates depend on NASA’s trajectory and local observing conditions.
- [Space Weather](https://github.com/jslow421/SpaceBits-services/blob/eefa90926b0a3d8d9d4f82f7f98bfff570f84159/docs/plans/space-weather.md) uses `/space-weather`. The NOAA OVATION maps and planetary Kp outlook expire separately. The night runs from 6 PM to 6 AM in the device’s time zone.

Both maps use [Natural Earth](https://www.naturalearthdata.com/) land outlines from [World Atlas 2.0.2](https://github.com/topojson/world-atlas) ([license](public/world-atlas-license.txt)). The shared [land rings](src/components/land.json) are longitude and latitude pairs from `land-110m.json`, rounded to hundredths of a degree and split at the antimeridian.

## Tonight

`/tonight` puts the next ISS pass, the aurora outlook, upcoming launches and the closest asteroid on one page, using the same feeds as their own pages. Each section follows its feature flag as well as `isTonightEnabled`, and loads and retries on its own. Tonight is the same local 6 PM to 6 AM night as the space weather outlook, except that a pass from midday counts as that evening’s.

## Page routing

Next.js exports each page as an HTML file. The [SpaceBitsWebPageRoutes viewer request function](cloudfront/SpaceBitsWebPageRoutes.js) maps extensionless page requests such as `/deep-space` and `/deep-space/` to `/deep-space.html`. The root uses CloudFront’s default `index.html`. Files and Next.js navigation payloads keep their original paths.

The function runs on distribution `E27NMC5UIA7ZLG` with the `cloudfront-js-2.0` runtime. Changes to the function require a separate CloudFront publication. Adding a page requires only the site export. After invalidation, the production workflow compares each page’s HTML with the response at its clean URL, trailing-slash URL and explicit HTML URL.

## GitHub Actions

[Build static site](.github/workflows/build.yml) builds pull requests, pushes to `main`, and manual runs. The build job runs without AWS credentials. The production job publishes the artifact from the same run, lets browsers cache `_next/static` files for a year, uploads the homepage last, retains existing S3 objects, and checks the public site after invalidating CloudFront.

| Event | Publication |
| --- | --- |
| Pull request or manual run on another branch | Never |
| Manual run on `main` | Only with `deploy` checked |
| Push to `main` | Only with the **repository** variable `AUTO_DEPLOY_PRODUCTION` set to `true` |

The legacy [CodeBuild buildspec](buildspec.yml) remains available during migration. Its webhook operates independently of GitHub Actions. A merge to `main` can still publish through CodeBuild until that trigger is disabled.

## Production setup

1. Confirm the AWS account and bucket region. Verify that the account owns both the bucket and distribution `E27NMC5UIA7ZLG`, and that the distribution serves `www.spacebits.net` from the root of `s3://spacebitsdotcom/` before granting access.
2. Create a GitHub [production environment](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) named `production`. Limit deployment branches to `main` only and allow no tags. Configure required reviewers if appropriate. Leave automatic publication off.
3. Reuse or configure the [GitHub OIDC provider in AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws). Use a dedicated publisher role with the trust and permissions below. Replace `ACCOUNT_ID` with the verified 12-digit account ID in both policies.
4. Set `AWS_ACCOUNT_ID`, `AWS_ROLE_ARN` (the publisher role ARN), and `AWS_REGION` (the bucket region) as **environment variables** in `production`. No long-lived AWS keys are needed.

### Role trust policy

The condition uses this repository's current OIDC subject format and [AWS GitHub claim keys](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_iam-condition-keys.html). If the repository switches to immutable subjects, update the exact subject before deploying.

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": {
      "Federated": "arn:aws:iam::ACCOUNT_ID:oidc-provider/token.actions.githubusercontent.com"
    },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": {
        "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
        "token.actions.githubusercontent.com:sub": "repo:jslow421/spacebits-web-next:environment:production",
        "token.actions.githubusercontent.com:repository_id": "688123219",
        "token.actions.githubusercontent.com:repository_owner_id": "14057934",
        "token.actions.githubusercontent.com:ref": "refs/heads/main"
      }
    }
  }]
}
```

### Publisher permissions

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::spacebitsdotcom/*",
      "Condition": {
        "StringEquals": { "s3:ResourceAccount": "ACCOUNT_ID" }
      }
    },
    {
      "Effect": "Allow",
      "Action": ["cloudfront:CreateInvalidation", "cloudfront:GetInvalidation"],
      "Resource": "arn:aws:cloudfront::ACCOUNT_ID:distribution/E27NMC5UIA7ZLG"
    }
  ]
}
```

If the bucket requires a customer-managed KMS key, scope any required encryption permissions to that key.

## Cutover and rollback

1. Verify a build-only run. Record the last known-good production revision, its Node.js version, the CodeBuild project settings, and the webhook filters. Retain a copy of the working export for rollback.
2. During the approved cutover, disable the CodeBuild trigger and drain queued and active builds. Keep the legacy project available. Confirm that only one publisher can write to production.
3. Once the workflow is on `main`, run **Build static site** manually on `main` with `deploy` checked. The job checks the current `main` revision before uploading. If `main` has advanced, start a fresh run.
4. After verification succeeds, test navigation from the homepage and reload each linked page.
5. Set the repository variable `AUTO_DEPLOY_PRODUCTION` to `true` to publish future pushes to `main`.

To roll back, turn off automatic publication and stop manual deployments. Cancel eligible push and manual runs that are still building, queued or awaiting approval. Let active uploads finish. Confirm that no run can still publish before restoring the saved export to the same bucket. Invalidate `/*` on the distribution and verify the public pages and assets. Only re-enable CodeBuild with the saved filters when GitHub publication is paused and the source revision is safe to deploy.
