// eslint-disable-next-line @typescript-eslint/no-unused-vars -- CloudFront invokes the handler by name.
function handler(event) {
	const request = event.request;
	if (request.method !== "GET" && request.method !== "HEAD") {
		return request;
	}

	const uri = request.uri;
	if (uri === "/" || /^\/(?:_next|api|\.well-known)(?:\/|$)/.test(uri)) {
		return request;
	}

	if (/\/\/|\\|%2f|%5c/i.test(uri) || /\/(?:\.|%2e){1,2}(?:\/|$)/i.test(uri)) {
		return request;
	}

	const page = uri.replace(/\/$/, "");
	// Only a dot in the last segment identifies a file.
	if (/\/[^/]*(?:\.|%2e)[^/]*$/i.test(page)) {
		return request;
	}

	request.uri = page + ".html";
	return request;
}
