# Releasing to npm

Pushing a version tag starts `publish.yml`, which waits for approval and then publishes to npm. For a normal release, follow the next section. The later sections describe the one-time setup, which is already in place, and matter only when you change or rebuild it.

## Release a version

1. In a pull request, set the new stable version with `npm version <version> --no-git-tag-version`, which updates `package.json` and `package-lock.json`. If the supported dsh range changed, update `engines.dsh`, its test, and the README together. Run `npm run skill:check` to confirm that the bundled skill is current.
2. Merge after CI passes. The workflow refuses a commit that is not on `main` and a tag that differs from the version in `package.json`. It does not run the tests, so confirm that CI passed on the merged commit.
3. Tag that commit and push the tag: `git tag v<version> <commit>`, then `git push origin v<version>`.
4. Open the tag's workflow run in **Actions**. Inspect the tagged commit and `.github/workflows/publish.yml`, then choose **Review deployments → npm-publish → Approve and deploy**. Reject the deployment if the revision differs from the intended release. [Reviewing deployments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/review-deployments)
5. Verify the version and provenance on npm.

npm never accepts the same version twice. If a release is wrong, publish a new patch version.

## Configure GitHub before enabling npm trust

In the `girapphe/memostem-dsh-plugin` repository, open **Settings → Environments** and create `npm-publish`. Save and verify these settings before creating the npm trusted publisher.

1. Enable **Required reviewers** and add exactly one individual user authorized to approve npm releases. Leave **Prevent self-review** off for this single-maintainer policy. The maintainer can approve their own deployment with a separate action after pushing the tag. Moving to two-person review requires a reviewed update to the workflow's expected policy before changing these settings.
2. Turn off **Allow administrators to bypass configured protection rules**. A listed administrator can still approve through the normal review flow. Administrators can edit environment settings, so keep administrative access limited.
3. Under **Deployment branches and tags**, choose **Selected branches and tags**. Add one rule with ref type **Tag** and pattern `v[0-9]*.[0-9]*.[0-9]*`. Leave the branch rules empty. This glob limits deployment to version-shaped tags. The workflow separately checks the exact stable version and that the tagged commit is on `main`.
4. Add the environment variable `NPM_RELEASE_REVIEWER_ID` under **Environment variables** on `npm-publish`. Set it to the numeric `id` from GitHub's public `GET /users/{username}` response for the selected maintainer. Set this variable only on `npm-publish` and keep the reviewer ID out of source. [GitHub user API](https://docs.github.com/en/rest/users/users#get-a-user)

Before binding npm, reopen the GitHub settings and verify them. With API version `2026-03-10`, confirm the public environment endpoint returns the exact reviewer ID, `prevent_self_review: false`, `can_admins_bypass: false`, and a `deployment_branch_policy` with `protected_branches: false` and `custom_branch_policies: true`. The deployment branch policies endpoint must return exactly one rule, of type `tag`, with the pattern above and no additional pages. The workflow stops if either response is unavailable, incomplete, or differs from this policy. [Environment API](https://docs.github.com/en/rest/deployments/environments#get-an-environment) · [Ref policy API](https://docs.github.com/en/rest/deployments/branch-policies#list-deployment-branch-policies)

GitHub enforces deployment approval before the job starts. The API check inside the workflow is defense in depth because a changed tagged workflow can omit that step. GitHub can create a referenced environment without protections if the name is missing. Revoke the npm binding before deleting the environment or relaxing its protections, then verify the restored settings before binding again. [GitHub environment settings](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) · [Deployment protection rules](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)

The protected environment supplies the required approval on its own. A separate tag ruleset can additionally limit who creates release tags and prevent tags from being moved or deleted. If configured, restrict creation to authorized release maintainers and keep update and deletion permissions narrower. [GitHub tag rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)

## Bind npm to the protected environment

When the reviewed workflow is on `main` and the first unused stable version is ready, open **Settings → Trusted publishing** for `@girapphe/dsh-plugin-memostem` on npm. Add a **GitHub Actions** trusted publisher with these values.

| Field | Value |
| --- | --- |
| Organization or user | `girapphe` |
| Repository | `memostem-dsh-plugin` |
| Workflow filename | `publish.yml` |
| Environment name | `npm-publish` |
| Allowed actions | Enable direct `npm publish`. Leave dist-tag management disabled. |

Use `npm-publish` for the binding and remove any environment-free binding for this workflow before enabling releases. npm matches the environment claim in GitHub's OIDC token. If a tagged revision changes the workflow, omitting or changing the job environment prevents it from matching the npm binding. Referencing `npm-publish` subjects that job to the repository's protection rules. The reviewer must still verify the tagged commit and its workflow before approving. [npm trusted publishers](https://docs.npmjs.com/trusted-publishers/#for-github-actions) · [GitHub OIDC environment claims](https://docs.github.com/en/actions/reference/security/oidc#filtering-for-a-specific-environment)

Complete the first successful publish within **two days** of creating the binding. If it expires before the first publish, delete the expired binding and recreate it after verifying the environment. [npm configuration expiry](https://docs.npmjs.com/trusted-publishers/#trusted-publisher-configuration-expiry)
