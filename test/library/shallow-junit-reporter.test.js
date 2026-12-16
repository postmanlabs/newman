const fs = require('fs'),

    _ = require('lodash'),
    sh = require('shelljs'),
    parseXml = require('xml2js').parseString,
    expect = require('chai').expect,

    newman = require('../../');

describe('JUnit reporter', function () {
    var outDir = 'out',
        outFile = outDir + '/newman-report.xml';

    beforeEach(function () {
        sh.test('-d', outDir) && sh.rm('-rf', outDir);
        sh.mkdir('-p', outDir);
    });

    afterEach(function () {
        sh.rm('-rf', outDir);
    });

    it('should correctly generate the JUnit report for a successful run', function (done) {
        newman.run({
            collection: 'test/fixtures/run/single-get-request.json',
            reporters: ['junit'],
            reporter: { junit: { export: outFile } }
        }, function (err) {
            if (err) { return done(err); }

            fs.readFile(outFile, function (err, data) {
                expect(err).to.not.be.ok;

                parseXml(data, function (error, result) {
                    expect(error).to.not.be.ok;

                    var testcase,
                        suite = _.get(result.testsuites, 'testsuite.0');

                    expect(result.testsuites.$).to.not.be.empty;
                    expect(result.testsuites.$.time).to.match(/^\d+\.\d{3}$/);

                    expect(suite).to.not.be.empty;
                    expect(suite.$).to.not.be.empty;
                    expect(suite.$.time).to.match(/^\d+\.\d{3}$/);

                    testcase = suite.testcase[0];
                    expect(testcase).to.not.be.empty;

                    expect(testcase.$).to.have.property('classname', 'ASimpleGetRequest');

                    expect(suite.$).to.have.property('tests', '1');
                    expect(suite.$).to.have.property('failures', '0');
                    expect(suite.$).to.have.property('errors', '0');

                    done();
                });
            });
        });
    });

    it('should report a test that passes in a later iteration as failed', function (done) {
        newman.run({
            collection: {
                item: [{
                    name: 'request',
                    request: 'https://postman-echo.com/get',
                    event: [{
                        listen: 'test',
                        script: 'pm.test("value is ok", () => pm.expect(pm.iterationData.get("value")).to.equal("ok"));'
                    }]
                }]
            },
            iterationData: [{ value: 'bad' }, { value: 'ok' }],
            reporters: ['junit'],
            reporter: { junit: { export: outFile } }
        }, function (err, summary) {
            if (err) { return done(err); }

            expect(summary.run.failures, 'should have 1 failure').to.have.lengthOf(1);

            parseXml(fs.readFileSync(outFile), function (error, result) {
                expect(error).to.not.be.ok;

                var suite = _.get(result.testsuites, 'testsuite.0');

                expect(suite.$).to.have.property('failures', '1');
                expect(suite.testcase).to.have.lengthOf(1);
                expect(suite.testcase[0].failure).to.have.lengthOf(1);
                expect(suite.testcase[0].failure[0].$.message)
                    .to.equal('expected \'bad\' to equal \'ok\'');

                done();
            });
        });
    });

    it('should correctly generate the JUnit report for a failed run', function (done) {
        newman.run({
            collection: 'test/fixtures/run/single-request-failing.json',
            reporters: ['junit'],
            reporter: { junit: { export: outFile } }
        }, function (err, summary) {
            expect(err).to.be.null;
            expect(summary.run.failures, 'should have 1 failure').to.have.lengthOf(1);
            fs.readFile(outFile, function (err, data) {
                expect(err).to.not.be.ok;

                parseXml(data, function (error, result) {
                    expect(error).to.not.be.ok;

                    var testcase,
                        suite = _.get(result.testsuites, 'testsuite.0');

                    expect(result.testsuites.$).to.not.be.empty;
                    expect(result.testsuites.$.time).to.match(/^\d+\.\d{3}$/);

                    expect(suite).to.not.be.empty;
                    expect(suite.$).to.not.be.empty;
                    expect(suite.$.time).to.match(/^\d+\.\d{3}$/);
                    expect(suite.testcase).to.not.be.empty;

                    expect(suite.$).to.have.property('tests', '1');
                    expect(suite.$).to.have.property('failures', '1');
                    expect(suite.$).to.have.property('errors', '0');

                    testcase = suite.testcase[0];
                    expect(testcase).to.not.be.empty;

                    expect(testcase.$).to.have.property('classname', 'StatusCodeTest');
                    expect(testcase.$.time).to.match(/^\d+\.\d{3}$/);
                    expect(testcase.failure).to.not.be.empty;
                    expect(testcase.failure[0]._).to.not.be.empty;
                    expect(testcase.failure[0].$).to.have.property('type', 'AssertionFailure');

                    expect(testcase.failure).to.not.be.empty;
                    done();
                });
            });
        });
    });

    it('should correctly produce the JUnit report for a run with AssertionError/TypeError', function (done) {
        newman.run({
            collection: 'test/fixtures/run/newman-report-test.json',
            reporters: ['junit'],
            reporter: { junit: { export: outFile } }
        }, function (err, summary) {
            expect(err).to.be.null;
            expect(summary.run.failures, 'should have 2 failures').to.have.lengthOf(2);
            fs.readFile(outFile, function (err, data) {
                expect(err).to.not.be.ok;

                parseXml(data, function (error, result) {
                    expect(error).to.not.be.ok;

                    var testcase,
                        suite = _.get(result.testsuites, 'testsuite.0');

                    expect(result.testsuites.$).to.not.be.empty;
                    expect(result.testsuites.$.time).to.match(/^\d+\.\d{3}$/);

                    expect(suite).to.not.be.empty;
                    expect(suite.$).to.not.be.empty;
                    expect(suite.$.time).to.match(/^\d+\.\d{3}$/);
                    expect(suite.testcase).to.not.be.empty;
                    expect(suite['system-err']).to.not.be.empty;

                    expect(suite.$).to.have.property('tests', '2');
                    expect(suite.$).to.have.property('failures', '1');
                    expect(suite.$).to.have.property('errors', '1');

                    testcase = suite.testcase[0];
                    expect(testcase).to.not.be.empty;

                    expect(testcase.$).to.have.property('classname', 'FailedRequest');
                    expect(testcase.$.time).to.match(/^\d+\.\d{3}$/);
                    expect(testcase.failure).to.not.be.empty;
                    expect(testcase.failure[0]._).to.not.be.empty;
                    expect(testcase.failure[0].$).to.have.property('type', 'AssertionFailure');

                    done();
                });
            });
        });
    });

    it('should correctly produce the JUnit report in a pre-existing directory', function (done) {
        newman.run({
            collection: 'test/fixtures/run/single-get-request.json',
            reporters: ['junit'],
            reporter: { junit: { export: outDir } }
        }, function (err) {
            expect(err).to.be.null;

            var dir = fs.readdirSync(outDir),
                file = dir[0];

            expect(dir).to.have.length(1);
            fs.stat(outDir + '/' + file, done);
        });
    });
});
