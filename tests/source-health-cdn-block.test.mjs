import test from "node:test";
import assert from "node:assert/strict";
import { isCdnBlock404, classify } from "../scripts/check-sources.mjs";

const s3Body =
  '<?xml version="1.0" encoding="UTF-8"?>\n<Error><Code>NoSuchKey</Code>' +
  "<Message>The resource you requested does not exist</Message></Error>";

test("a 404 served by CloudFront from S3 is a CDN block, not a dead page", async () => {
  const res = new Response(s3Body, {
    status: 404,
    headers: { server: "AmazonS3", "x-cache": "Error from cloudfront", "content-type": "application/xml" },
  });
  assert.equal(await isCdnBlock404(res), true);
  assert.equal(classify({ ok: false, status: 404, error: null, cdnBlock: true }), "warn");
});

test("a HEAD 404 from CloudFront and S3 with no body is a CDN block", async () => {
  const res = new Response(null, {
    status: 404,
    headers: { server: "AmazonS3", "x-cache": "Error from cloudfront" },
  });
  assert.equal(await isCdnBlock404(res), true);
});

test("the site's own 404 is still a dead link", async () => {
  const res = new Response("<html><title>404</title></html>", {
    status: 404,
    headers: { server: "Microsoft-IIS/10.0", "x-cache": "Miss from cloudfront" },
  });
  assert.equal(await isCdnBlock404(res), false);
  assert.equal(classify({ ok: false, status: 404, error: null, cdnBlock: false }), "fail");
});

test("a 200 is never a CDN block", async () => {
  const res = new Response("ok", {
    status: 200,
    headers: { server: "AmazonS3", "x-cache": "Error from cloudfront" },
  });
  assert.equal(await isCdnBlock404(res), false);
});
