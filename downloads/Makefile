# Licensed under the MIT License
# https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE


# Download python-build
PYTHON_BUILD_DIR ?= ../../python-build
define WGET
ifeq '$$(wildcard $(notdir $(1)))' ''
$$(info Downloading $(notdir $(1)))
$$(shell [ -f $(PYTHON_BUILD_DIR)/$(notdir $(1)) ] && cp $(PYTHON_BUILD_DIR)/$(notdir $(1)) . || $(call WGET_CMD, $(1)))
endif
endef
WGET_CMD = if command -v wget >/dev/null 2>&1; then wget -q -c $(1); else curl -f -Os $(1); fi
$(eval $(call WGET, https://craigahobbs.github.io/python-build/Makefile.tool))
$(eval $(call WGET, https://craigahobbs.github.io/python-build/pylintrc))


# Include python-build
include Makefile.tool


# The maintainer's own packages are exempt from the minimum release age
RELEASE_AGE_EXCLUDE := bare-script


# Development dependencies
TESTS_REQUIRE := bare-script coverage pylint


.PHONY: help
help:
	@echo "            [data]"


.PHONY: clean
clean:
	rm -rf Makefile.tool pylintrc


# Run the unit tests (TEST="testName" runs one BareScript test); -d surfaces builtin debug logs
test: $(DEFAULT_VENV_BUILD)
	$(DEFAULT_VENV_BIN)/bare -d -m test/runTests.bare$(if $(TEST), -v vUnittestTest "'$(TEST)'")
	$(DEFAULT_VENV_PYTHON) -m coverage run --branch --data-file=build/.coverage --include=downloads.py -m unittest discover -s test
	$(DEFAULT_VENV_PYTHON) -m coverage report --data-file=build/.coverage --fail-under=100 -m


# Lint every script standalone. -x lints and executes (libraries + test files);
# -s lints the test runners without executing them (that's `make test`).
lint: $(DEFAULT_VENV_BUILD)
	$(DEFAULT_VENV_PYTHON) -m pylint downloads.py test/test_downloads.py
	$(DEFAULT_VENV_BIN)/bare -x -m *.bare test/test*.bare
	$(DEFAULT_VENV_BIN)/bare -s -m test/runTests.bare


.PHONY: data
data: $(DEFAULT_VENV_BUILD)
	$(DEFAULT_VENV_PYTHON) downloads.py
