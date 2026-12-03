# Releasing to npm

## Configure GitHub before enabling npm trust

In the `girapphe/memostem-dsh-plugin` repository, open **Settings → Environments** and create `npm-publish`. Save and verify these settings before creating the npm trusted publisher.

1. Enable **Required reviewers** and add the maintainer authorized to approve npm releases. One listed reviewer must approve each deployment. Leave **Prevent self-review** off while there is one maintainer. That maintainer may explicitly approve a deployment they triggered after pushing the tag. This requires a separate action by the same person. Enable **Prevent self-review** once a second authorized reviewer can approve deployments.
2. Turn off **Allow administrators to bypass configured protection rules**. A listed administrator can still approve through the normal review flow. Administrators can edit environment settings, so keep administrative access limited.
3. Under **Deployment branches and tags**, choose **Selected branches and tags**. Add one rule with ref type **Tag** and pattern `v[0-9]*.[0-9]*.[0-9]*`. Leave the branch rules empty. This glob limits deployment to version-shaped tags. The workflow separately checks the exact stable version and that the tagged commit is on `main`.

GitHub can create a referenced environment without protections when the name is missing. The workflow checks for a configured reviewer and selected-ref policy before proceeding. Verify the reviewer identities, administrator bypass switch, and exact tag rule in GitHub settings. Revoke the npm binding before deleting the environment or relaxing its protections, then verify the restored settings before binding again. [GitHub environment settings](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) · [Deployment protection rules](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)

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

## Approve a release

After pushing a new tag that matches the unused stable version in `package.json`, open its workflow run in **Actions**. Inspect the tagged commit and `.github/workflows/publish.yml`, then choose **Review deployments → npm-publish → Approve and deploy**. Reject the deployment if the revision differs from the intended release. Afterward, verify the version and provenance on npm. [Reviewing deployments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/review-deployments)
