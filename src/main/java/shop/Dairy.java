package shop;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.nio.file.*;
import java.time.LocalDate;
import java.util.*;

@SpringBootApplication
@RestController
public class Dairy {
 public static void main(String[] args){SpringApplication.run(Dairy.class,args);}
 record Sale(int ml,int price){}
 record Day(int rate,Map<Integer,Integer> milk,List<Sale> sales){}
 record Book(long version,List<String> farmers,Map<LocalDate,Day> days){}
 private final Path file=Path.of("ledger.json");
 private final ObjectMapper json;
 private Book book;
 Dairy(ObjectMapper mapper) throws Exception {
  json=mapper;
  book=Files.exists(file)?json.readValue(file.toFile(),Book.class):new Book(0,List.of(),Map.of());
 }
 @GetMapping("/book") synchronized Book read(){return book;}
 static void check(boolean ok){if(!ok)throw new ResponseStatusException(HttpStatus.BAD_REQUEST);}
 @PutMapping("/book") synchronized Book save(@RequestBody Book b)throws Exception{
  if(b.version()!=book.version())throw new ResponseStatusException(HttpStatus.CONFLICT);
  var names=b.farmers();
  check(names.size()>=book.farmers().size() && names.subList(0,book.farmers().size()).equals(book.farmers()));
  check(names.stream().allMatch(n->!n.isBlank()&&n.length()<=60));
  check(b.days().keySet().containsAll(book.days().keySet()));
  for(var d:b.days().values()){
   check(d.rate()>=0&&d.rate()<=1000000);
   d.milk().forEach((i,v)->check(i>=0&&i<names.size()&&v>=0&&v<=10000000&&(v==0||d.rate()>0)));
   for(var s:d.sales())check(s.ml()>0&&s.ml()<=10000000&&s.price()>0&&s.price()<=1000000);
  }
  var next=new Book(b.version()+1,names,b.days());
  var tmp=Path.of("ledger.tmp");
  json.writeValue(tmp.toFile(),next);
  Files.move(tmp,file,StandardCopyOption.ATOMIC_MOVE,StandardCopyOption.REPLACE_EXISTING);
  return book=next;
 }
}
