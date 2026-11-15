using Bashkiria.Events.Parser.Parsing;

public class PublicationPolicyTests
{
    [Fact]
    public void MissingOptionalFactsDoNotRequireReviewOrInventValues()
    {
        var candidate = new EventCandidate { Title = "Событие", SourceUrl = new Uri("https://example.org/event"),
            StartDate = new DateOnly(2027, 1, 1), StartTime = new TimeOnly(18, 0),
            Issues = [new("unknown_price", "Цена уточняется"), new("unknown_age", "Возраст уточняется")] };
        Assert.False(candidate.RequiresReview);
        Assert.Null(candidate.PriceMin); Assert.Null(candidate.AgeLimit);
        Assert.True(ParsingIssuePolicy.Confidence(candidate.Issues) >= 0.9m);
    }

    [Theory]
    [InlineData("start_time_conflict")]
    [InlineData("unconfirmed_status")]
    [InlineData("expired")]
    [InlineData("new_unknown_issue")]
    public void ConflictsAndUnknownIssuesRequireReview(string code)
    {
        var candidate = new EventCandidate { Title = "Событие", SourceUrl = new Uri("https://example.org/event"),
            StartDate = new DateOnly(2027, 1, 1), StartTime = new TimeOnly(18, 0), Issues = [new(code, "Проверка")] };
        Assert.True(candidate.RequiresReview);
    }
}
