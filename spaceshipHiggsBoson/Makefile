# Licensed under the MIT License
# https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE


# Download javascript-build
JAVASCRIPT_BUILD_DIR ?= ../../javascript-build
define WGET
ifeq '$$(wildcard $(notdir $(1)))' ''
$$(info Downloading $(notdir $(1)))
$$(shell [ -f $(JAVASCRIPT_BUILD_DIR)/$(notdir $(1)) ] && cp $(JAVASCRIPT_BUILD_DIR)/$(notdir $(1)) . || $(call WGET_CMD, $(1)))
endif
endef
WGET_CMD = if command -v wget >/dev/null 2>&1; then wget -q -c $(1); else curl -f -Os $(1); fi
$(eval $(call WGET, https://craigahobbs.github.io/javascript-build/Makefile.base))
$(eval $(call WGET, https://craigahobbs.github.io/javascript-build/jsdoc.json))


# The movies - each in its own directory under movies/, with its page, its modules, and its tests (movies/*/test/)
NODE_TEST_ARGS := --test-reporter spec "test/**/*.js" "movies/*/test/*.js"
C8_ARGS := --100 --all --allowExternal --src lib/ --src test/ --src movies/
LINT_ARGS := lib/ test/ movies/
JSDOC_ARGS := -c jsdoc.json -r README.md lib/ movies/*/*.js


# Include javascript-build
USE_JSDOM := 1
include Makefile.base


# The maintainer's own packages are exempt from the minimum release age
RELEASE_AGE_EXCLUDE := bare-script picosong picovox


clean:
	rm -rf Makefile.base jsdoc.json


help:
	@echo '            [run|vendor]'


# The site is this directory, as GitHub Pages serves it - the page (index.html), the application (lib/), and its
# packages (vendor/ - each its npm package's library, which the page's import map names). make vendor copies the
# packages from node_modules (bare-script without its command-line tool and its include sources - the browser's
# includes are compiled into includeSource.js), and make commit runs it, so that the committed packages are package.json's.
.PHONY: vendor
commit: vendor
vendor: build/npm.build
	rm -rf vendor
	for PACKAGE in bare-script picosong picovox; do \
		mkdir -p vendor/$$PACKAGE && \
		cp -R node_modules/$$PACKAGE/lib node_modules/$$PACKAGE/package.json node_modules/$$PACKAGE/LICENSE vendor/$$PACKAGE/ || exit 1; \
	done
	rm -rf vendor/bare-script/lib/include vendor/bare-script/lib/bare.js vendor/bare-script/lib/optionsNode.js


# Serve the site locally - http://localhost:8000/ (for the user, not for a coding agent - it never returns)
.PHONY: run
run: vendor
	python3 -m http.server
